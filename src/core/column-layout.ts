import type { FixedSide, TableColumn } from '../types';
import { IS_DEV } from './env';

/** 独立选择列的内部标识与固定宽度（定宽列不参与测量与弹性分配） */
export const SELECTION_KEY = '__DATA_TABLE_SELECTION__';
export const SELECTION_COLUMN_WIDTH = 48;
/** 既无 width / minWidth 又尚未测量完成的列的兜底宽度 */
export const DEFAULT_COLUMN_WIDTH = 100;

/** 列的稳定标识，用作测量宽度缓存的 key */
export function columnKey<T>(col: TableColumn<T>, index: number): string {
  return `${String(col.dataIndex)}#${index}`;
}

export interface ResolvedColumn<T> {
  col: TableColumn<T>;
  key: string;
  /** 视觉列序下标 */
  index: number;
  width: number;
  fixed?: FixedSide;
  /** 独立注入的选择列 */
  isSelection: boolean;
  /** 合并宿主列：在原内容前组合渲染选择框 */
  mergesSelection: boolean;
}

/** 列布局结果。left / center / right 三段拼接即 columns（左固定连续在最前、右固定连续在最后） */
export interface ColumnLayout<T> {
  columns: ResolvedColumn<T>[];
  left: ResolvedColumn<T>[];
  center: ResolvedColumn<T>[];
  right: ResolvedColumn<T>[];
  widths: number[];
  totalWidth: number;
}

export interface SelectionLayout {
  position: 'first' | 'last';
  mergeIntoDataIndex?: string;
}

function reorderFixed<T>(cols: TableColumn<T>[]): TableColumn<T>[] {
  const lefts = cols.filter((c) => c.fixed === 'left');
  const mids = cols.filter((c) => c.fixed !== 'left' && c.fixed !== 'right');
  const rights = cols.filter((c) => c.fixed === 'right');
  return [...lefts, ...mids, ...rights];
}

/**
 * 列装配：注入 / 合并选择框，并把左固定归位最前、右固定归位最后。
 * 独立选择列按 position 自动打 fixed（first → left、last → right）并归入对应固定流；
 * 合并模式不注入新列，只返回宿主 dataIndex；宿主不存在时回退为独立选择列。
 */
export function mergeColumns<T>(
  columns: TableColumn<T>[],
  selection: SelectionLayout | null,
): { columns: TableColumn<T>[]; mergeIntoDataIndex: string | null } {
  if (!selection) {
    return { columns: reorderFixed(columns), mergeIntoDataIndex: null };
  }
  const { position, mergeIntoDataIndex } = selection;
  if (mergeIntoDataIndex != null) {
    if (columns.some((c) => String(c.dataIndex) === mergeIntoDataIndex)) {
      return { columns: reorderFixed(columns), mergeIntoDataIndex };
    }
    if (IS_DEV) {
      console.warn(
        `[DataTable] rowSelection.mergeIntoDataIndex="${mergeIntoDataIndex}" 未匹配到任何列，回退为独立选择列`,
      );
    }
  }

  const selectionColumn: TableColumn<T> = {
    title: '',
    dataIndex: SELECTION_KEY,
    width: SELECTION_COLUMN_WIDTH,
    align: 'center',
    fixed: position === 'last' ? 'right' : 'left',
  };
  const base = reorderFixed(columns);
  const insertAt = base.findIndex((column) =>
    position === 'first' ? column.fixed !== 'left' : column.fixed === 'right',
  );
  const index = insertAt === -1 ? base.length : insertAt;
  return {
    columns: [...base.slice(0, index), selectionColumn, ...base.slice(index)],
    mergeIntoDataIndex: null,
  };
}

/** 批次测量宽度并入累计表：同列取最大值，返回新对象 */
export function mergeMaxWidths(
  base: Record<string, number>,
  batch: Record<string, number>,
): Record<string, number> {
  const next = { ...base };
  for (const [key, width] of Object.entries(batch)) {
    next[key] = Math.max(next[key] ?? 0, width);
  }
  return next;
}

/**
 * 列宽解析：
 * 1. 基础宽 = 固定 width，或 max(测量宽, minWidth)，兜底默认宽；
 * 2. 总宽 < 容器宽时剩余空间均分给自适应列（余数补给最后一个），总宽严格等于容器宽；
 *    总宽 ≥ 容器宽时不拉伸不压缩，按真实宽横向滚动；
 * 3. 按 fixed 拆成 left / center / right 三段。
 */
export function resolveColumnLayout<T>(
  mergedColumns: TableColumn<T>[],
  measuredWidths: Record<string, number>,
  containerWidth: number,
  mergeIntoDataIndex?: string | null,
): ColumnLayout<T> {
  const widths: number[] = [];
  const elastic: number[] = [];
  let totalWidth = 0;
  mergedColumns.forEach((col, i) => {
    let width: number;
    if (col.width != null) {
      width = col.width;
    } else {
      const base = Math.max(measuredWidths[columnKey(col, i)] ?? 0, col.minWidth ?? 0);
      width = base > 0 ? base : DEFAULT_COLUMN_WIDTH;
      elastic.push(i);
    }
    widths.push(width);
    totalWidth += width;
  });

  if (containerWidth > 0 && totalWidth < containerWidth && elastic.length > 0) {
    const remaining = containerWidth - totalWidth;
    const share = Math.floor(remaining / elastic.length);
    elastic.forEach((i) => {
      widths[i] += share;
    });
    widths[elastic[elastic.length - 1]] += remaining - share * elastic.length;
    totalWidth = containerWidth;
  }

  const columns = mergedColumns.map<ResolvedColumn<T>>((col, index) => ({
    col,
    key: columnKey(col, index),
    index,
    width: widths[index],
    fixed: col.fixed === 'left' || col.fixed === 'right' ? col.fixed : undefined,
    isSelection: col.dataIndex === SELECTION_KEY,
    mergesSelection: mergeIntoDataIndex != null && String(col.dataIndex) === mergeIntoDataIndex,
  }));

  return {
    columns,
    left: columns.filter((c) => c.fixed === 'left'),
    center: columns.filter((c) => c.fixed == null),
    right: columns.filter((c) => c.fixed === 'right'),
    widths,
    totalWidth,
  };
}

/** 从 start 起连续 span 列的宽度之和（子表 colSpan 用） */
export function spanWidth<T>(columns: ResolvedColumn<T>[], start: number, span: number): number {
  let width = 0;
  for (let i = start; i < start + span && i < columns.length; i += 1) width += columns[i].width;
  return width;
}
