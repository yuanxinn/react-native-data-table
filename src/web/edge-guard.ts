/** 守卫读取滚动容器的最小接口，便于无 DOM 单测 */
export interface EdgeScroller {
  readonly scrollLeft: number;
  readonly maxScrollLeft: number;
}

/** 判定轴向前允许的位移；小于浏览器自身的滚动阈值（约 5–10px），保证我们先做决定 */
export const EDGE_GUARD_SLOP = 4;
/** 边缘判定的像素容差：iOS 的 scrollLeft 可能停在小数位 */
const EDGE_TOLERANCE = 1;

export type EdgeGuardPhase = 'idle' | 'pending' | 'blocking' | 'released';

/**
 * 横向边缘守卫：浏览器一旦开始原生滚动，后续 touchmove 就不可取消，所以只能在手势起手阶段判定——
 * 起手时容器已在横向边缘且手指往外拖（或容器根本不能横滚）就拦下本次触摸（不回弹、页面也不被带动），
 * 其余情况完全交给浏览器原生滚动。同一次触摸一旦拦截就不再放行：中途放行会让浏览器接管后撞边回弹。
 */
export class HorizontalEdgeGuard {
  private phaseValue: EdgeGuardPhase = 'idle';
  private touchId = -1;
  private startX = 0;
  private startY = 0;
  private scrollLeft = 0;
  private maxScrollLeft = 0;

  constructor(private readonly scroller: () => EdgeScroller | null) {}

  get phase(): EdgeGuardPhase {
    return this.phaseValue;
  }

  /** 手指落下：只跟踪第一根手指，第二根落下即放行（让浏览器处理多指手势） */
  start(touchId: number, x: number, y: number): void {
    if (this.phaseValue !== 'idle') {
      this.phaseValue = 'released';
      return;
    }
    const scroller = this.scroller();
    if (!scroller) return;
    this.touchId = touchId;
    this.startX = x;
    this.startY = y;
    this.scrollLeft = scroller.scrollLeft;
    this.maxScrollLeft = scroller.maxScrollLeft;
    this.phaseValue = 'pending';
  }

  /** 返回 true 表示调用方应 preventDefault */
  move(touchId: number, x: number, y: number): boolean {
    if (touchId !== this.touchId) return false;
    if (this.phaseValue === 'blocking') return true;
    if (this.phaseValue !== 'pending') return false;

    const dx = x - this.startX;
    const dy = y - this.startY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < EDGE_GUARD_SLOP) return false;
    if (Math.abs(dy) > Math.abs(dx)) {
      this.phaseValue = 'released';
      return false;
    }
    const atStart = this.scrollLeft <= EDGE_TOLERANCE;
    const atEnd = this.scrollLeft >= this.maxScrollLeft - EDGE_TOLERANCE;
    const outward = this.maxScrollLeft <= 0 || (dx > 0 && atStart) || (dx < 0 && atEnd);
    this.phaseValue = outward ? 'blocking' : 'released';
    return outward;
  }

  end(touchId: number): void {
    if (touchId !== this.touchId) return;
    this.reset();
  }

  cancel(): void {
    this.reset();
  }

  private reset(): void {
    this.phaseValue = 'idle';
    this.touchId = -1;
  }
}
