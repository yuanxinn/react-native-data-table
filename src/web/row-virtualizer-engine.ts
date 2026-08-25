import { HeightIndex, assignSlots, computeRowWindow, sameWindow } from '../core/row-window';
import type { RowWindow } from '../core/row-window';

/** 未测量行的初始估高；测量若干行后改用实测均值 */
export const INITIAL_ROW_ESTIMATE = 44;
/** 视口上下各多渲染的像素距离 */
export const OVERSCAN = 400;
/** 容器尚未布局时假定的视口高度，保证首帧就有行 */
const FALLBACK_VIEWPORT = 800;
/** 实测行数不超过此值时，均值变化会回写到未测量行 */
const REESTIMATE_LIMIT = 50;

export interface RowSlot {
  slot: number;
  rowIndex: number;
}

export interface VirtualSnapshot {
  /** 按槽位顺序 */
  slots: RowSlot[];
  paddingTop: number;
  paddingBottom: number;
}

/** 引擎对滚动容器的全部依赖，便于在无 DOM 环境下测试 */
export interface ScrollerAdapter {
  readonly scrollTop: number;
  readonly maxScrollTop: number;
  scrollBy(delta: number): void;
  scrollTo(top: number, animated: boolean): void;
}

type FrameScheduler = (callback: () => void) => number;

const EMPTY_WINDOW: RowWindow = { start: 0, end: 0 };

function toSlots(map: ReadonlyMap<number, number>): RowSlot[] {
  return [...map.entries()]
    .map(([rowIndex, slot]) => ({ slot, rowIndex }))
    .sort((a, b) => a.slot - b.slot);
}

/**
 * 纵向虚拟化引擎：持有行高索引与窗口 / 槽位状态，对外是一个可订阅的快照源
 * （配合 useSyncExternalStore）。滚动事件只记录偏移并在下一帧合并重算，窗口不变就不通知。
 * 首个可见行之上的行高回填会同步补偿 scrollTop，避免内容在手指下跳动。
 */
export class RowVirtualizerEngine {
  private readonly heightCache = new Map<string, number>();
  private estimate = INITIAL_ROW_ESTIMATE;
  private measuredCount = 0;
  private measuredTotal = 0;
  private index = HeightIndex.uniform(0, INITIAL_ROW_ESTIMATE);
  private rowKeys: string[] = [];

  private viewport = FALLBACK_VIEWPORT;
  private scrollTop = 0;
  private bodyOffset = 0;
  private stickyInset = 0;
  private firstVisible = 0;

  private window: RowWindow = EMPTY_WINDOW;
  private slotMap: ReadonlyMap<number, number> = new Map();
  private pool = 0;
  private frame: number | null = null;
  private dirty = false;

  private snapshot: VirtualSnapshot = { slots: [], paddingTop: 0, paddingBottom: 0 };
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly scroller: () => ScrollerAdapter | null,
    private readonly requestFrame: FrameScheduler = (cb) => requestAnimationFrame(cb),
    private readonly cancelFrame: (id: number) => void = (id) => cancelAnimationFrame(id),
  ) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snapshot;

  /** 数据变化：按缓存重建索引（已量过的行保留实测高）并同步重算窗口 */
  setRows = (rowKeys: string[]) => {
    if (rowKeys === this.rowKeys) return;
    this.rowKeys = rowKeys;
    this.index = new HeightIndex(rowKeys.map((key) => this.heightCache.get(key) ?? this.estimate));
    this.dirty = true;
    this.recompute();
  };

  handleScroll = (scrollTop: number) => {
    this.scrollTop = scrollTop;
    this.schedule();
  };

  setViewport = (height: number) => {
    this.viewport = height > 0 ? height : FALLBACK_VIEWPORT;
    this.schedule();
  };

  /** 行区在滚动内容中的起点（页面级头 + 表头高）与吸顶表头占用的顶部内边距 */
  setBodyOffset = (offset: number, stickyInset: number) => {
    this.bodyOffset = offset;
    this.stickyInset = stickyInset;
    this.schedule();
  };

  measureRow = (rowIndex: number, height: number) => {
    const key = this.rowKeys[rowIndex];
    if (key == null || height <= 0) return;
    const known = this.heightCache.has(key);
    this.heightCache.set(key, height);
    if (!known) {
      this.measuredCount += 1;
      this.measuredTotal += height;
      this.reestimate();
    }
    const delta = this.index.set(rowIndex, height);
    if (delta === 0) return;
    if (rowIndex < this.firstVisible) {
      const scroller = this.scroller();
      if (scroller) {
        scroller.scrollBy(delta);
        this.scrollTop = scroller.scrollTop;
      }
    }
    this.dirty = true;
    this.schedule();
  };

  scrollTo = (top: number, animated: boolean) => {
    this.scroller()?.scrollTo(Math.max(0, top), animated);
  };

  scrollToIndex = (rowIndex: number, animated: boolean) => {
    const clamped = Math.min(Math.max(0, rowIndex), Math.max(0, this.index.count - 1));
    this.scrollTo(this.bodyOffset + this.index.prefix(clamped) - this.stickyInset, animated);
  };

  scrollToEnd = (animated: boolean) => {
    const scroller = this.scroller();
    if (scroller) this.scrollTo(scroller.maxScrollTop, animated);
  };

  dispose = () => {
    if (this.frame != null) {
      this.cancelFrame(this.frame);
      this.frame = null;
    }
  };

  /** 早期样本会明显修正估高；回写到未测量行，让总高与滚动条尽快接近真实 */
  private reestimate() {
    if (this.measuredCount > REESTIMATE_LIMIT) return;
    const estimate = this.measuredTotal / this.measuredCount;
    if (Math.abs(estimate - this.estimate) <= 2) return;
    this.estimate = estimate;
    this.rowKeys.forEach((key, i) => {
      if (!this.heightCache.has(key)) this.index.set(i, estimate);
    });
  }

  private schedule() {
    if (this.frame != null) return;
    this.frame = this.requestFrame(() => {
      this.frame = null;
      this.recompute();
    });
  }

  private recompute() {
    const offset = this.scrollTop - this.bodyOffset;
    this.firstVisible = this.index.lowerBound(offset);
    const next = computeRowWindow(this.index, offset, this.viewport, OVERSCAN);
    const changed = !sameWindow(next, this.window);
    if (!changed && !this.dirty) return;
    this.dirty = false;
    if (changed) {
      this.pool = Math.max(this.pool, next.end - next.start);
      this.slotMap = assignSlots(this.slotMap, next, this.pool);
      this.window = next;
    }
    this.snapshot = {
      slots: changed ? toSlots(this.slotMap) : this.snapshot.slots,
      paddingTop: this.index.prefix(next.start),
      paddingBottom: this.index.total() - this.index.prefix(next.end),
    };
    this.listeners.forEach((listener) => listener());
  }
}
