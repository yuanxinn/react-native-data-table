/**
 * Web 纵向虚拟化的纯计算部分：行高索引、可见窗口、槽位分配。
 * 不碰 DOM，便于单测覆盖边界。
 */

/** Fenwick 树维护行高前缀和：单行更新与前缀查询均为 O(log n)，定位首个可见行 O(log n) */
export class HeightIndex {
  private readonly heights: number[];
  private readonly tree: number[];

  constructor(heights: readonly number[]) {
    const n = heights.length;
    this.heights = heights.slice();
    this.tree = new Array<number>(n + 1).fill(0);
    // O(n) 建树
    for (let i = 1; i <= n; i += 1) {
      this.tree[i] += this.heights[i - 1];
      const parent = i + (i & -i);
      if (parent <= n) this.tree[parent] += this.tree[i];
    }
  }

  static uniform(count: number, height: number): HeightIndex {
    return new HeightIndex(new Array<number>(count).fill(height));
  }

  get count(): number {
    return this.heights.length;
  }

  get(index: number): number {
    return this.heights[index] ?? 0;
  }

  /** 更新单行高度，返回变化量 */
  set(index: number, height: number): number {
    if (index < 0 || index >= this.heights.length) return 0;
    const delta = height - this.heights[index];
    if (delta === 0) return 0;
    this.heights[index] = height;
    for (let i = index + 1; i <= this.heights.length; i += i & -i) {
      this.tree[i] += delta;
    }
    return delta;
  }

  /** [0, count) 前 count 行的高度和 */
  prefix(count: number): number {
    let sum = 0;
    for (let i = Math.min(count, this.heights.length); i > 0; i -= i & -i) {
      sum += this.tree[i];
    }
    return sum;
  }

  total(): number {
    return this.prefix(this.heights.length);
  }

  /** 包含纵向偏移 offset 的行下标；越界时夹到 [0, count - 1]，空索引返回 0 */
  lowerBound(offset: number): number {
    const n = this.heights.length;
    if (n === 0 || offset <= 0) return 0;
    let position = 0;
    let remaining = offset;
    let step = 1;
    while (step * 2 <= n) step *= 2;
    for (; step > 0; step >>= 1) {
      const next = position + step;
      if (next <= n && this.tree[next] <= remaining) {
        position = next;
        remaining -= this.tree[next];
      }
    }
    return Math.min(position, n - 1);
  }
}

/** 半开区间 [start, end) */
export interface RowWindow {
  start: number;
  end: number;
}

/** 视口上下各扩 overscan 像素的渲染窗口 */
export function computeRowWindow(
  index: HeightIndex,
  scrollTop: number,
  viewportHeight: number,
  overscan: number,
): RowWindow {
  if (index.count === 0) return { start: 0, end: 0 };
  const start = index.lowerBound(scrollTop - overscan);
  const end = Math.min(index.count, index.lowerBound(scrollTop + viewportHeight + overscan) + 1);
  return { start, end: Math.max(end, start) };
}

export function sameWindow(a: RowWindow, b: RowWindow): boolean {
  return a.start === b.start && a.end === b.end;
}

/**
 * 槽位分配（组件复用）：仍在窗口内的行保留原槽位，离开窗口的槽位按序复用给新进入的行。
 * 这样窗口平移时 React 只更新少数几个槽位的内容，而不是卸载 / 挂载整行。
 * 返回 行下标 → 槽位 的映射；poolSize 须不小于窗口长度。
 */
export function assignSlots(
  previous: ReadonlyMap<number, number>,
  window: RowWindow,
  poolSize: number,
): Map<number, number> {
  const next = new Map<number, number>();
  const used = new Set<number>();
  for (let row = window.start; row < window.end; row += 1) {
    const slot = previous.get(row);
    if (slot != null && slot < poolSize && !used.has(slot)) {
      next.set(row, slot);
      used.add(slot);
    }
  }
  let cursor = 0;
  for (let row = window.start; row < window.end; row += 1) {
    if (next.has(row)) continue;
    while (used.has(cursor)) cursor += 1;
    next.set(row, cursor);
    used.add(cursor);
  }
  return next;
}
