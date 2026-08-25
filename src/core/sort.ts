import type { SortOrder, SortParams } from '../types';

/** 排序轮转：null → ascend → descend → null */
export function nextSortOrder(current: SortOrder): SortOrder {
  if (current === null) return 'ascend';
  return current === 'ascend' ? 'descend' : null;
}

/** 某列当前的排序态；未受控或非当前列时为 null */
export function sortOrderOf(currentSort: SortParams | undefined, dataIndex: string): SortOrder {
  return currentSort && currentSort.dataIndex === dataIndex ? currentSort.order : null;
}
