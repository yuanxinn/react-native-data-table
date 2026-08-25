import type { ComponentType, ReactElement, ReactNode, Ref } from 'react';
import type { DimensionValue, StyleProp, TextStyle, ViewStyle } from 'react-native';

import type { DataTableTheme } from './theme';

export type ColumnAlign = 'left' | 'center' | 'right';
export type FixedSide = 'left' | 'right';
export type SortOrder = 'ascend' | 'descend' | null;
export type CheckboxAlign = 'top' | 'center' | 'bottom';

export interface TableColumn<T> {
  title: string;
  dataIndex: keyof T | string;
  /** 固定列宽。设置后不参与自适应测量，也不分配剩余弹性空间 */
  width?: number;
  /** 自适应列的最小宽度 */
  minWidth?: number;
  align?: ColumnAlign;
  /** 固定列。左固定统一归位到最前、右固定归位到最后 */
  fixed?: FixedSide;
  /** 表头可点击排序，点击触发 onSort（组件本身不排序数据） */
  sorter?: boolean;
  /** 列级单元格样式，同时作用于表头与数据单元格，优先级高于全局 cellStyle */
  cellStyle?: StyleProp<ViewStyle>;
  /** 按行数据动态返回样式，仅作用于数据单元格，优先级最高 */
  renderCellStyle?: (record: T, index: number) => StyleProp<ViewStyle>;
  render?: (record: T, index: number) => ReactNode;
  /** 自定义表头内容，优先于 title；同样参与列宽测量 */
  renderHeader?: () => ReactNode;
  /** 仅表头单元格样式，优先级高于列级 cellStyle */
  headerCellStyle?: StyleProp<ViewStyle>;
  /** 仅默认标题文本的文字样式 */
  headerTextStyle?: StyleProp<TextStyle>;
}

export interface RowSelectionConfig<T> {
  selectedRowKeys: string[];
  /**
   * 选中变化回调。keys / rows 按 data 顺序返回；不在当前 data 中的已选 key 原样保留在 keys 末尾
   * （服务端分页跨页选择场景），对应 rows 无法给出。
   */
  onChange: (selectedRowKeys: string[], selectedRows: T[]) => void;
  getCheckboxProps?: (record: T) => { disabled?: boolean };
  /** 独立选择列的位置，默认 'first'；设置 mergeIntoDataIndex 后忽略 */
  position?: 'first' | 'last';
  /** 自定义行选择框（纯展示，按压由组件处理）。选中 / 未选两态宽度须一致，否则列宽抖动 */
  renderCheckbox?: (selected: boolean, record: T) => ReactNode;
  /** 自定义表头全选框，含半选态；纯展示 */
  renderHeaderCheckbox?: (state: {
    checked: boolean;
    indeterminate: boolean;
    disabled: boolean;
  }) => ReactNode;
  /** 把选择框合并进指定 dataIndex 的列，而不是独立建列 */
  mergeIntoDataIndex?: string;
  /** 合并模式下选择框在单元格内的垂直对齐，默认 'center' */
  checkboxAlign?: CheckboxAlign;
}

/** 命令式句柄 */
export interface DataTableHandle {
  /** 全选所有未禁用行（已选中的禁用行保持原状） */
  selectAll: () => void;
  /** 清空可选行的选中（禁用行的已选状态保留） */
  clearSelection: () => void;
  scrollToTop: (animated?: boolean) => void;
  /** 滚动到指定数据行；下标基于当前页已上屏数据（测量扣留中的行不计入） */
  scrollToIndex: (index: number, animated?: boolean) => void;
  scrollToEnd: (animated?: boolean) => void;
  /** 横向滚动归零 */
  scrollToLeft: () => void;
}

export interface SortParams {
  dataIndex: string;
  order: SortOrder;
}

/**
 * 子表列：字段与父表独立，靠 colIndex 对齐到父表「视觉列序」的某列，复用其列宽与固定钉住。
 */
export interface SubColumn<S> {
  /** 对齐到父表视觉列序的下标（含内部注入的选择列、固定列归位后的顺序） */
  colIndex: number;
  /** 跨列数，默认 1；宽度取所跨父列宽度之和 */
  colSpan?: number;
  dataIndex?: keyof S | string;
  /** 默认继承父列 align */
  align?: ColumnAlign;
  cellStyle?: StyleProp<ViewStyle>;
  renderCellStyle?: (row: S, index: number) => StyleProp<ViewStyle>;
  render?: (row: S, index: number) => ReactNode;
}

/**
 * 子表规格。默认泛型必须是 any：SubColumn.render 的行参数处于逆变位，
 * 用 unknown 会让 getSubTable 返回 SubTableSpec<自定义行类型> 时签名不兼容。
 */
export interface SubTableSpec<S = any> {
  rows: S[];
  /** 可稀疏：只定义关心的列，其余父列自动填等宽空占位 */
  columns: SubColumn<S>[];
  rowStyle?: StyleProp<ViewStyle>;
  cellStyle?: StyleProp<ViewStyle>;
  /** 仅作用于未走子列 render 的默认文本 */
  cellTextStyle?: StyleProp<TextStyle>;
}

/**
 * 边框配置。省略 = 仅横向行分隔线；false = 全关；true = 默认横线；对象 = 三类线独立开关。
 */
export interface DataTableBorder {
  /** 默认 theme.line */
  color?: string;
  /** 默认 StyleSheet.hairlineWidth */
  width?: number;
  /** 行分隔线，默认 true */
  horizontal?: boolean;
  /** 列分隔线，默认 false；参与列宽测量 */
  vertical?: boolean;
  /** 表格外边框，默认 false */
  outer?: boolean;
}

/** 分页器自定义渲染时拿到的状态与动作 */
export interface PaginationRenderProps {
  current: number;
  pageSize: number;
  total: number;
  pageCount: number;
  /** 当前页覆盖的记录区间（1 起始，闭区间），空数据时为 [0, 0] */
  range: [number, number];
  pageSizeOptions?: number[];
  onChange: (page: number, pageSize: number) => void;
}

/**
 * 分页配置，语义对齐 antd Table：
 * - 不传 total：前端切片，组件按 current / pageSize 从 data 中取当前页；
 * - 传 total：服务端分页，data 即当前页数据，分页器按 total 计算页数。
 * current / pageSize 支持受控与非受控（default*）两种用法。
 */
export interface PaginationConfig {
  current?: number;
  defaultCurrent?: number;
  pageSize?: number;
  defaultPageSize?: number;
  total?: number;
  /** 提供多个选项时显示每页条数切换 */
  pageSizeOptions?: number[];
  onChange?: (page: number, pageSize: number) => void;
  /** 只有一页时隐藏分页器，默认 false */
  hideOnSinglePage?: boolean;
  /** 总数文案，如 `(total, [from, to]) => \`第 ${from}-${to} 条 / 共 ${total} 条\`` */
  showTotal?: (total: number, range: [number, number]) => ReactNode;
  /** 每页条数选项的文案，默认 `${size} 条/页` */
  pageSizeLabel?: (size: number) => string;
  /** 分页器容器样式 */
  style?: StyleProp<ViewStyle>;
  /** 完全自定义分页器 UI */
  render?: (props: PaginationRenderProps) => ReactNode;
}

export interface DataTableProps<T, D = unknown> {
  data: T[];
  columns: TableColumn<T>[];
  /** 必须返回全局唯一且稳定的行 key */
  keyExtractor: (item: T, index: number) => string;

  /**
   * 重测信号：值变化时原地重新测量全部自适应列并整体替换列宽（行不下屏、纵向位置不变）。
   * 典型用法是传入全局字体缩放倍率。
   */
  remeasureKey?: string | number;

  /** 固定高度，优先于 maxHeight */
  height?: DimensionValue;
  /** 在父 flex 布局内自然撑高但不超过此值 */
  maxHeight?: DimensionValue;

  striped?: boolean;
  /** 斑马纹 [偶数行, 奇数行] 背景，默认 [theme.rowBg, theme.headerBg] */
  stripeColors?: [string, string];
  highlightOnRowPress?: boolean;
  /** 行按压高亮色，默认 theme.primaryLight */
  highlightColor?: string;
  /** 行点击回调；与展开行共存时先回调、再切换展开 */
  onRowPress?: (record: T, index: number) => void;

  rowSelection?: RowSelectionConfig<T>;

  /** 表头吸顶，默认 true */
  stickyHeader?: boolean;

  ref?: Ref<DataTableHandle>;
  /** 表头排序点击回调；组件不排序数据 */
  onSort?: (params: SortParams) => void;
  currentSort?: SortParams;
  /** 全局自定义排序图标；三态宽度须一致 */
  renderSortIcon?: (order: SortOrder) => ReactNode;

  /** 分页；不传或 false 时全量渲染 */
  pagination?: PaginationConfig | false;

  /** 只随纵向滚动的页面级头部（横向固定不动） */
  ListHeaderComponent?: ComponentType | ReactElement | null;
  /** 只随纵向滚动的页面级尾部 */
  ListFooterComponent?: ComponentType | ReactElement | null;
  ListEmptyComponent?: ComponentType | ReactElement | null;

  /** 展开模式：'custom' 固定详情面板（默认）；'sub-table' 异步联动子表 */
  expandedRowType?: 'custom' | 'sub-table';
  expandedRowStyle?: StyleProp<ViewStyle>;
  /**
   * custom 模式的详情面板，占满视口宽、横向固定不动。
   * columnWidths 为父表最终列宽（视觉顺序），subData 为 onExpandFetch 的返回。
   */
  renderExpandedRow?: (record: T, index: number, columnWidths: number[], subData?: D) => ReactNode;
  /** 展开时异步取数；结果按行 key 缓存 */
  onExpandFetch?: (record: T, index: number) => Promise<D>;
  /** sub-table 模式：由子数据产出子表规格 */
  getSubTable?: (record: T, index: number, subData: D) => SubTableSpec;
  /** 判空；默认 null / undefined / 空数组视为空 */
  isExpandedDataEmpty?: (subData: D) => boolean;
  renderExpandedLoading?: (columnWidths: number[]) => ReactNode;
  renderExpandedError?: (error: unknown, retry: () => void, columnWidths: number[]) => ReactNode;
  renderExpandedEmpty?: (columnWidths: number[]) => ReactNode;
  /** 子表横滚是否与父表联动，默认 true */
  subTableSyncScroll?: boolean;
  /** 子表是否同步父表固定列，默认 true */
  subTableSyncFixedColumns?: boolean;
  /** 展开 / 折叠过渡时长（ms），默认 200；0 关闭动画 */
  expandAnimationDuration?: number;

  style?: StyleProp<ViewStyle>;
  headerStyle?: StyleProp<ViewStyle>;
  headerTextStyle?: StyleProp<TextStyle>;
  rowStyle?: StyleProp<ViewStyle>;
  /** 全局单元格基础样式，可被列级 cellStyle / renderCellStyle 覆盖 */
  cellStyle?: StyleProp<ViewStyle>;
  /** 默认文本单元格的文字样式 */
  cellTextStyle?: StyleProp<TextStyle>;
  border?: boolean | DataTableBorder;
  /** 与内置主题浅合并，只覆盖传入的 token */
  theme?: Partial<DataTableTheme>;
}
