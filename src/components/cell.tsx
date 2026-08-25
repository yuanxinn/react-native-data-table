import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';

import type { CheckboxAlign, ColumnAlign, SubColumn, TableColumn } from '../types';

/** 排序箭头区宽度：真实表头与离屏测量必须使用同一值，否则 sorter 列测宽偏小导致换行 */
export const SORT_ICON_WIDTH = 16;

const alignItems: Record<ColumnAlign, ViewStyle['alignItems']> = {
  left: 'flex-start',
  center: 'center',
  right: 'flex-end',
};

/**
 * 数据单元格样式链（低 → 高）：内置基础 → 全局 cellStyle → 列 cellStyle → renderCellStyle。
 * 离屏测量与真实单元格共用，padding / 边框带来的宽度才会被算进去；返回值不含 width。
 */
export function composeCellStyle<T>(opts: {
  col: TableColumn<T>;
  cellStyle?: StyleProp<ViewStyle>;
  /** 传入则应用 renderCellStyle（表头不传） */
  record?: { item: T; index: number };
}): StyleProp<ViewStyle> {
  const { col, cellStyle, record } = opts;
  return [
    styles.cellBase,
    cellStyle,
    col.cellStyle,
    record && col.renderCellStyle ? col.renderCellStyle(record.item, record.index) : undefined,
  ];
}

/** 表头单元格样式链：内置基础 → 全局 cellStyle → 列 cellStyle → 列 headerCellStyle */
export function composeHeaderCellStyle<T>(opts: {
  col: TableColumn<T>;
  cellStyle?: StyleProp<ViewStyle>;
}): StyleProp<ViewStyle> {
  return [styles.cellBase, opts.cellStyle, opts.col.cellStyle, opts.col.headerCellStyle];
}

/** 子表单元格样式链，与父表对称 */
export function composeSubCellStyle<S>(opts: {
  col: SubColumn<S>;
  cellStyle?: StyleProp<ViewStyle>;
  row?: { item: S; index: number };
}): StyleProp<ViewStyle> {
  const { col, cellStyle, row } = opts;
  return [
    styles.cellBase,
    cellStyle,
    col.cellStyle,
    row && col.renderCellStyle ? col.renderCellStyle(row.item, row.index) : undefined,
  ];
}

function readField(record: unknown, field: unknown): string {
  const value = (record as Record<string, unknown>)[String(field)];
  return value == null ? '' : String(value);
}

/** 数据单元格内容：优先列 render，否则按 dataIndex 取值渲染文本（不截断，宽度由测量保证） */
export function renderCellContent<T>(
  col: TableColumn<T>,
  record: T,
  index: number,
  textColor: string,
  cellTextStyle?: StyleProp<TextStyle>,
): ReactNode {
  if (col.render) return col.render(record, index);
  return (
    <Text style={[styles.cellText, { color: textColor }, cellTextStyle]}>
      {readField(record, col.dataIndex)}
    </Text>
  );
}

/** 表头内容：优先 renderHeader，否则默认标题；文字样式链 内置 → 全局 → 列级 */
export function renderHeaderContent<T>(
  col: TableColumn<T>,
  textColor: string,
  headerTextStyle?: StyleProp<TextStyle>,
): ReactNode {
  if (col.renderHeader) return col.renderHeader();
  return (
    <Text style={[styles.headerText, { color: textColor }, headerTextStyle, col.headerTextStyle]}>
      {col.title}
    </Text>
  );
}

export function renderSubCellContent<S>(
  col: SubColumn<S>,
  row: S,
  index: number,
  textColor: string,
  cellTextStyle?: StyleProp<TextStyle>,
): ReactNode {
  if (col.render) return col.render(row, index);
  if (col.dataIndex == null) return null;
  return (
    <Text style={[styles.cellText, { color: textColor }, cellTextStyle]}>
      {readField(row, col.dataIndex)}
    </Text>
  );
}

const selectionAlign: Record<CheckboxAlign, ViewStyle['alignItems']> = {
  top: 'flex-start',
  center: 'center',
  bottom: 'flex-end',
};

/** 合并模式：[选择框][原内容] 横向排布；行、表头、离屏测量三处共用，选择框宽度一并计入测量 */
export function renderSelectionCell({
  checkbox,
  content,
  align = 'center',
}: {
  checkbox: ReactNode;
  content: ReactNode;
  align?: CheckboxAlign;
}): ReactNode {
  return (
    <View style={[styles.selectionRow, { alignItems: selectionAlign[align] }]}>
      {checkbox}
      <View style={styles.selectionContent}>{content}</View>
    </View>
  );
}

/** 单元格外框：定宽 + 水平对齐 + 样式链 + 竖线；列宽永远最后追加，任何样式都不得覆盖 */
export function CellBox({
  width,
  align = 'left',
  style,
  borderStyle,
  header,
  children,
}: {
  width: number;
  align?: ColumnAlign;
  style: StyleProp<ViewStyle>;
  borderStyle?: StyleProp<ViewStyle>;
  header?: boolean;
  children: ReactNode;
}) {
  return (
    <View
      role={header ? 'columnheader' : 'cell'}
      style={[{ alignItems: alignItems[align] }, style, borderStyle, { width }]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  cellBase: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  cellText: {
    fontSize: 14,
  },
  headerText: {
    fontSize: 14,
    fontWeight: '600',
  },
  selectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  selectionContent: {
    flexShrink: 1,
  },
});
