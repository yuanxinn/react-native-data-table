import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';

import type { ResolvedBorder } from '../core/border';
import type { ColumnLayout } from '../core/column-layout';
import type {
  CheckboxAlign,
  RowSelectionConfig,
  SortOrder,
  SortParams,
  SubTableSpec,
} from '../types';

export interface SelectionRenderConfig<T> {
  renderCheckbox?: RowSelectionConfig<T>['renderCheckbox'];
  renderHeaderCheckbox?: RowSelectionConfig<T>['renderHeaderCheckbox'];
  checkboxAlign?: CheckboxAlign;
  getCheckboxProps?: RowSelectionConfig<T>['getCheckboxProps'];
  onToggle: (key: string) => void;
}

export interface ExpansionConfig<T> {
  type: 'custom' | 'sub-table';
  style?: StyleProp<ViewStyle>;
  renderExpandedRow?: (
    record: T,
    index: number,
    columnWidths: number[],
    subData?: unknown,
  ) => ReactNode;
  getSubTable?: (record: T, index: number, subData: unknown) => SubTableSpec;
  /** 是否配置了 onExpandFetch；未配置时不对 subData 做判空（同步子表没有 subData） */
  hasFetch: boolean;
  isEmpty?: (subData: unknown) => boolean;
  renderLoading?: (columnWidths: number[]) => ReactNode;
  renderError?: (error: unknown, retry: () => void, columnWidths: number[]) => ReactNode;
  renderEmpty?: (columnWidths: number[]) => ReactNode;
  syncScroll: boolean;
  syncFixedColumns: boolean;
  onRetry: (key: string) => void;
  onSubMeasured: (key: string, widths: Record<string, number>) => void;
}

/**
 * 整表共享配置：行 / 表头 / 展开区经 Context 读取，避免几十个 props 逐层透传。
 * 只放变化不频繁的内容；每行独有的状态（选中、展开、子表状态）仍走 props 以保住 memo。
 */
export interface TableConfig<T> {
  layout: ColumnLayout<T>;
  containerWidth: number;
  border: ResolvedBorder;
  cellStyle?: StyleProp<ViewStyle>;
  cellTextStyle?: StyleProp<TextStyle>;
  rowStyle?: StyleProp<ViewStyle>;
  /** rowStyle 里的背景色；固定列组必须与行同底色 */
  rowBackground: string;
  headerStyle?: StyleProp<ViewStyle>;
  headerTextStyle?: StyleProp<TextStyle>;
  headerBackground: string;
  stripeColors: [string, string] | null;
  highlightColor?: string;
  onRowPress?: (record: T, index: number) => void;
  expandable: boolean;
  expandAnimationDuration: number;
  onToggleExpand: (key: string) => void;
  selection: SelectionRenderConfig<T> | null;
  expansion: ExpansionConfig<T>;
  renderSortIcon?: (order: SortOrder) => ReactNode;
  onSortPress: (dataIndex: string) => void;
}

/** 表头独有且高频变化的状态，单独成 Context 避免每次勾选都让全部行重渲染 */
export interface HeaderState {
  allChecked: boolean;
  someChecked: boolean;
  selectionDisabled: boolean;
  onToggleAll: () => void;
  currentSort?: SortParams;
}

const TableConfigContext = createContext<TableConfig<unknown> | null>(null);
const HeaderStateContext = createContext<HeaderState | null>(null);

export const TableConfigProvider =
  TableConfigContext.Provider as React.Provider<TableConfig<unknown> | null>;
export const HeaderStateProvider = HeaderStateContext.Provider;

export function useTableConfig<T>(): TableConfig<T> {
  const config = useContext(TableConfigContext);
  if (!config) throw new Error('[DataTable] 表格子组件必须渲染在 DataTable 内部');
  return config as TableConfig<T>;
}

export function useHeaderState(): HeaderState {
  const state = useContext(HeaderStateContext);
  if (!state) throw new Error('[DataTable] 表头必须渲染在 DataTable 内部');
  return state;
}
