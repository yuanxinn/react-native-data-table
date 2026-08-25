import { memo } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ResolvedColumn } from '../core/column-layout';
import { sortOrderOf } from '../core/sort';
import { useDataTableTheme } from '../theme';
import { CellBox, composeHeaderCellStyle, renderHeaderContent, renderSelectionCell } from './cell';
import { Checkbox } from './checkbox';
import { FixedGroup } from './fixed-group';
import { SortableTitle } from './sort-title';
import { useHeaderState, useTableConfig } from './table-config';

function HeaderRowInner() {
  const config = useTableConfig<unknown>();
  const header = useHeaderState();
  const theme = useDataTableTheme();
  const {
    layout,
    selection,
    border,
    cellStyle,
    headerStyle,
    headerTextStyle,
    headerBackground,
    renderSortIcon,
    onSortPress,
  } = config;

  const checkbox = () =>
    selection?.renderHeaderCheckbox ? (
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{
          checked: header.someChecked ? 'mixed' : header.allChecked,
          disabled: header.selectionDisabled,
        }}
        disabled={header.selectionDisabled}
        hitSlop={8}
        onPress={header.onToggleAll}
      >
        {selection.renderHeaderCheckbox({
          checked: header.allChecked,
          indeterminate: header.someChecked,
          disabled: header.selectionDisabled,
        })}
      </Pressable>
    ) : (
      <Checkbox
        checked={header.allChecked}
        indeterminate={header.someChecked}
        disabled={header.selectionDisabled}
        onPress={header.onToggleAll}
      />
    );

  const renderCell = (rc: ResolvedColumn<unknown>) => {
    let inner: ReactNode;
    if (rc.isSelection) {
      inner = checkbox();
    } else {
      const dataIndex = String(rc.col.dataIndex);
      const title = renderHeaderContent(rc.col, theme.text, headerTextStyle);
      const content = rc.col.sorter ? (
        <SortableTitle
          order={sortOrderOf(header.currentSort, dataIndex)}
          onPress={() => onSortPress(dataIndex)}
          idleColor={theme.disabled}
          activeColor={theme.primary}
          renderSortIcon={renderSortIcon}
        >
          {title}
        </SortableTitle>
      ) : (
        title
      );
      inner = rc.mergesSelection
        ? renderSelectionCell({ checkbox: checkbox(), content, align: selection?.checkboxAlign })
        : content;
    }
    return (
      <CellBox
        key={rc.key}
        header
        width={rc.width}
        align={rc.col.align}
        borderStyle={border.cell}
        style={composeHeaderCellStyle({ col: rc.col, cellStyle })}
      >
        {inner}
      </CellBox>
    );
  };

  return (
    <View
      role="row"
      style={[
        styles.row,
        { width: layout.totalWidth, backgroundColor: headerBackground },
        border.row,
        headerStyle,
      ]}
    >
      {layout.left.length > 0 ? (
        <FixedGroup side="left" header backgroundColor={headerBackground}>
          {layout.left.map(renderCell)}
        </FixedGroup>
      ) : null}
      {layout.center.map(renderCell)}
      {layout.right.length > 0 ? (
        <FixedGroup side="right" header backgroundColor={headerBackground}>
          {layout.right.map(renderCell)}
        </FixedGroup>
      ) : null}
    </View>
  );
}

export const HeaderRow = memo(HeaderRowInner);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
});
