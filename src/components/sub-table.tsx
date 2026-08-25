import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spanWidth } from '../core/column-layout';
import { useWidthCollector } from '../hooks/use-width-collector';
import { useDataTableTheme } from '../theme';
import type { SubColumn, SubTableSpec } from '../types';
import { CellBox, composeSubCellStyle, renderSubCellContent } from './cell';
import { FixedGroup } from './fixed-group';
import { ghostStyles } from './ghost-measurer';
import { useTableConfig } from './table-config';

type AnySubColumn = SubColumn<unknown>;

/** 子列按 colIndex 建表；重复 colIndex 以先声明者为准 */
function indexSubColumns(columns: SubColumn<unknown>[]): Map<number, AnySubColumn> {
  const map = new Map<number, AnySubColumn>();
  columns.forEach((c) => {
    if (!map.has(c.colIndex)) map.set(c.colIndex, c);
  });
  return map;
}

/**
 * 子表：按父表视觉列序铺子行，命中的子列走自定义渲染、未定义的父列填等宽空占位保持对齐；
 * 单元格按父列的 fixed 归入左 / 中 / 右三组，复用父表的固定列钉住。
 */
export function SubTable({
  spec,
  fixedBackground,
}: {
  spec: SubTableSpec;
  fixedBackground: string;
}) {
  const { layout, border, expansion } = useTableConfig();
  const theme = useDataTableTheme();
  const colByIndex = useMemo(() => indexSubColumns(spec.columns), [spec.columns]);

  const renderRow = (row: unknown, rowIndex: number) => {
    const groups: Record<'left' | 'center' | 'right', ReactNode[]> = {
      left: [],
      center: [],
      right: [],
    };
    let i = 0;
    while (i < layout.columns.length) {
      const base = layout.columns[i];
      const subCol = colByIndex.get(i);
      const span = subCol ? Math.max(1, subCol.colSpan ?? 1) : 1;
      const col: AnySubColumn = subCol ?? { colIndex: i };
      groups[expansion.syncFixedColumns ? (base.fixed ?? 'center') : 'center'].push(
        <CellBox
          key={i}
          width={span > 1 ? spanWidth(layout.columns, i, span) : base.width}
          align={subCol?.align ?? base.col.align}
          borderStyle={border.cell}
          style={composeSubCellStyle({
            col,
            cellStyle: spec.cellStyle,
            row: { item: row, index: rowIndex },
          })}
        >
          {subCol ? renderSubCellContent(col, row, rowIndex, theme.text, spec.cellTextStyle) : null}
        </CellBox>,
      );
      i += span;
    }
    return (
      <View
        key={rowIndex}
        role="row"
        style={[styles.row, { width: layout.totalWidth }, border.row, spec.rowStyle]}
      >
        {groups.left.length > 0 ? (
          <FixedGroup side="left" backgroundColor={fixedBackground}>
            {groups.left}
          </FixedGroup>
        ) : null}
        {groups.center}
        {groups.right.length > 0 ? (
          <FixedGroup side="right" backgroundColor={fixedBackground}>
            {groups.right}
          </FixedGroup>
        ) : null}
      </View>
    );
  };

  return <View style={{ width: layout.totalWidth }}>{spec.rows.map(renderRow)}</View>;
}

/**
 * 子表离屏测量：子格按自然宽度渲染，onLayout 收集后并入父表列宽（取 max）。
 * 只测 colSpan = 1 且父列为自适应（width 未设）的子列。
 */
export function SubTableMeasurer({
  spec,
  onMeasured,
}: {
  spec: SubTableSpec;
  onMeasured: (widths: Record<string, number>) => void;
}) {
  const { layout, border } = useTableConfig();
  const theme = useDataTableTheme();
  const targets = spec.columns.filter(
    (c) => (c.colSpan ?? 1) === 1 && layout.columns[c.colIndex]?.col.width == null,
  );
  const collect = useWidthCollector(targets.length * spec.rows.length, onMeasured);

  return (
    <View style={ghostStyles.lane} pointerEvents="none" aria-hidden>
      {targets.map((subCol) => {
        const colKey = layout.columns[subCol.colIndex].key;
        const col = subCol as AnySubColumn;
        return (
          <View key={colKey} style={ghostStyles.column}>
            {spec.rows.map((row, rowIndex) => (
              <View
                key={rowIndex}
                style={[
                  composeSubCellStyle({
                    col,
                    cellStyle: spec.cellStyle,
                    row: { item: row, index: rowIndex },
                  }),
                  border.cell,
                ]}
                onLayout={(e) => collect(colKey, `${colKey}:${rowIndex}`, e)}
              >
                {renderSubCellContent(col, row, rowIndex, theme.text, spec.cellTextStyle)}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
});
