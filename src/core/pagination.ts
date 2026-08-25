export const DEFAULT_PAGE_SIZE = 20;

export interface PaginationState {
  current: number;
  pageSize: number;
  total: number;
  pageCount: number;
  /** 当前页覆盖的记录区间（1 起始，闭区间）；无数据时 [0, 0] */
  range: [number, number];
}

/** 页码夹紧到合法范围；pageCount 至少为 1，保证分页器总有一页可显示 */
export function resolvePagination(input: {
  current: number;
  pageSize: number;
  total: number;
}): PaginationState {
  const pageSize = Math.max(1, Math.floor(input.pageSize) || DEFAULT_PAGE_SIZE);
  const total = Math.max(0, Math.floor(input.total) || 0);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, Math.floor(input.current) || 1), pageCount);
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const to = total === 0 ? 0 : Math.min(current * pageSize, total);
  return { current, pageSize, total, pageCount, range: [from, to] };
}

export function slicePage<T>(data: T[], current: number, pageSize: number): T[] {
  const start = (current - 1) * pageSize;
  return data.slice(start, start + pageSize);
}

/** 省略号占位：'gap-before' 在当前页之前，'gap-after' 在当前页之后 */
export type PageItem = number | 'gap-before' | 'gap-after';

/**
 * 分页器页码序列（对齐 antd）：总页数 ≤ 7 时全部展示；否则首尾固定，
 * 当前页靠近两端时展示连续 5 页，居中时展示当前页前后各一页，其余用省略号折叠。
 */
export function buildPageItems(current: number, pageCount: number): PageItem[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, 'gap-after', pageCount];
  if (current >= pageCount - 3) {
    return [1, 'gap-before', pageCount - 4, pageCount - 3, pageCount - 2, pageCount - 1, pageCount];
  }
  return [1, 'gap-before', current - 1, current, current + 1, 'gap-after', pageCount];
}
