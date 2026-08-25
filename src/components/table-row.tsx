import { memo, useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ResolvedColumn } from '../core/column-layout';
import type { AsyncEntry } from '../hooks/use-expandable';
import type { RowSource } from '../renderer-types';
import { useDataTableTheme } from '../theme';
import { CellBox, composeCellStyle, renderCellContent, renderSelectionCell } from './cell';
import { Checkbox } from './checkbox';
import { ExpandTransition } from './expand-transition';
import { ExpandedArea } from './expanded-area';
import { FixedGroup } from './fixed-group';
import { useTableConfig } from './table-config';

/** 每行独有的状态，走 props 以保住 memo；整表配置经 Context 读取 */
export interface TableRowProps<T, D> {
  item: T;
  index: number;
  itemKey: string;
  selected: boolean;
  selectionDisabled?: boolean;
  expanded: boolean;
  async?: AsyncEntry<D>;
  subMeasured: boolean;
}

function TableRowInner<T, D>({
  item,
  index,
  itemKey,
  selected,
  selectionDisabled,
  expanded,
  async,
  subMeasured,
}: TableRowProps<T, D>) {
  const config = useTableConfig<T>();
  const theme = useDataTableTheme();
  const {
    layout,
    selection,
    border,
    cellStyle,
    cellTextStyle,
    rowStyle,
    rowBackground,
    stripeColors,
    highlightColor,
    onRowPress,
    expandable,
    expandAnimationDuration,
    onToggleExpand,
  } = config;

  // 按 key 记录按压态：Web 端槽位复用时换行即自动失效
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const pressed = pressedKey === itemKey;
  const pressable = expandable || onRowPress != null;
  const interactive = pressable || highlightColor != null;

  const handlePress = useCallback(() => {
    onRowPress?.(item, index);
    if (expandable) onToggleExpand(itemKey);
  }, [onRowPress, item, index, expandable, onToggleExpand, itemKey]);
  const handlePressIn = useCallback(() => {
    if (highlightColor != null) setPressedKey(itemKey);
  }, [highlightColor, itemKey]);
  const handlePressOut = useCallback(() => setPressedKey(null), []);
  const toggleSelect = useCallback(() => selection?.onToggle(itemKey), [selection, itemKey]);

  const background =
    pressed && highlightColor != null
      ? highlightColor
      : stripeColors
        ? stripeColors[index % 2]
        : rowBackground;

  const checkbox = () =>
    selection?.renderCheckbox ? (
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected, disabled: selectionDisabled }}
        disabled={selectionDisabled}
        hitSlop={8}
        onPress={toggleSelect}
      >
        {selection.renderCheckbox(selected, item)}
      </Pressable>
    ) : (
      <Checkbox checked={selected} disabled={selectionDisabled} onPress={toggleSelect} />
    );

  const renderCell = (rc: ResolvedColumn<T>) => {
    let inner: ReactNode;
    if (rc.isSelection) {
      inner = checkbox();
    } else {
      const content = renderCellContent(rc.col, item, index, theme.text, cellTextStyle);
      inner = rc.mergesSelection
        ? renderSelectionCell({ checkbox: checkbox(), content, align: selection?.checkboxAlign })
        : content;
    }
    return (
      <CellBox
        key={rc.key}
        width={rc.width}
        align={rc.col.align}
        borderStyle={border.cell}
        style={composeCellStyle({ col: rc.col, cellStyle, record: { item, index } })}
      >
        {inner}
      </CellBox>
    );
  };

  const cells = (
    <>
      {layout.left.length > 0 ? (
        <FixedGroup side="left" backgroundColor={background}>
          {layout.left.map(renderCell)}
        </FixedGroup>
      ) : null}
      {layout.center.map(renderCell)}
      {layout.right.length > 0 ? (
        <FixedGroup side="right" backgroundColor={background}>
          {layout.right.map(renderCell)}
        </FixedGroup>
      ) : null}
    </>
  );

  const shellStyle = [
    styles.row,
    { width: layout.totalWidth },
    border.row,
    rowStyle,
    { backgroundColor: background },
  ];
  const shell = interactive ? (
    <Pressable
      role="row"
      style={shellStyle}
      onPress={pressable ? handlePress : undefined}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
    >
      {cells}
    </Pressable>
  ) : (
    <View role="row" style={shellStyle}>
      {cells}
    </View>
  );

  if (!expandable) return shell;

  // key=itemKey：行被复用承载新数据时过渡容器重挂，直接呈现目标态、不播动画
  return (
    <View>
      {shell}
      <ExpandTransition key={itemKey} expanded={expanded} duration={expandAnimationDuration}>
        <ExpandedArea
          item={item}
          index={index}
          itemKey={itemKey}
          async={async}
          subMeasured={subMeasured}
        />
      </ExpandTransition>
    </View>
  );
}

export const TableRow = memo(TableRowInner) as typeof TableRowInner;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
});

/** 两端 renderer 共用：按下标从行数据源派生一行的 props */
export function renderTableRow<T, D>(source: RowSource<T, D>, index: number) {
  const item = source.rows[index];
  const key = source.rowKeys[index];
  const state = source.rowState;
  return (
    <TableRow
      item={item}
      index={index}
      itemKey={key}
      selected={state.selectedSet.has(key)}
      selectionDisabled={state.selectionDisabledOf?.(item)}
      expanded={state.expandedKeys.has(key)}
      async={state.asyncState[key]}
      subMeasured={state.subMeasuredKeys.has(key)}
    />
  );
}
