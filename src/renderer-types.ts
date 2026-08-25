import type { ReactElement, Ref } from 'react';

import type { AsyncEntry } from './hooks/use-expandable';

/** 两端 renderer 共同实现的滚动句柄；DataTable 的命令式方法转发到这里 */
export interface TableRendererHandle {
  scrollToTop: (animated: boolean) => void;
  scrollToIndex: (index: number, animated: boolean) => void;
  scrollToEnd: (animated: boolean) => void;
  scrollToLeft: () => void;
}

/** 每行状态的来源；renderer 据此为每一行派生 TableRowProps。任一集合变化都会换一个新对象 */
export interface RowStateSource<T, D> {
  selectedSet: ReadonlySet<string>;
  selectionDisabledOf?: (item: T) => boolean | undefined;
  expandedKeys: ReadonlySet<string>;
  asyncState: Record<string, AsyncEntry<D>>;
  subMeasuredKeys: ReadonlySet<string>;
}

export interface RowSource<T, D> {
  /** 已测量放行的当前页数据（与 rowKeys 同序） */
  rows: T[];
  rowKeys: string[];
  rowState: RowStateSource<T, D>;
}

export interface TableRendererProps<T, D> extends RowSource<T, D> {
  ref?: Ref<TableRendererHandle>;
  stickyHeader: boolean;
  /** 已包成固定面板的页面级头 / 尾 / 空态；不需要时为 null */
  listHeader: ReactElement | null;
  listFooter: ReactElement | null;
  listEmpty: ReactElement | null;
}
