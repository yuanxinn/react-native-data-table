import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { LayoutChangeEvent, ViewStyle } from 'react-native';

import { FixedPanel } from './components/fixed-panel';
import { GhostMeasurer } from './components/ghost-measurer';
import { Pagination } from './components/pagination';
import { renderNode } from './components/render-node';
import { HeaderStateProvider, TableConfigProvider } from './components/table-config';
import type { HeaderState, TableConfig } from './components/table-config';
import { resolveBorder } from './core/border';
import { columnKey, mergeColumns, resolveColumnLayout } from './core/column-layout';
import { nextSortOrder, sortOrderOf } from './core/sort';
import { resolveTableSize } from './core/table-size';
import { useColumnMeasure } from './hooks/use-column-measure';
import { useExpandable } from './hooks/use-expandable';
import { usePagination } from './hooks/use-pagination';
import { useRowSelection } from './hooks/use-row-selection';
import { NativeTable } from './native/native-table';
import type { RowStateSource, TableRendererHandle } from './renderer-types';
import { DataTableThemeProvider, resolveTheme } from './theme';
import type { DataTableHandle, DataTableProps, SubTableSpec } from './types';
import { WebTable } from './web/web-table';

const IS_WEB = Platform.OS === 'web';

function backgroundOf(style: unknown, fallback: string): string {
  return (
    (StyleSheet.flatten(style) as ViewStyle | undefined)?.backgroundColor?.toString() ?? fallback
  );
}

function fixedPanel(node: ReactElement | null): ReactElement | null {
  return node ? <FixedPanel>{node}</FixedPanel> : null;
}

/**
 * 表格入口：装配列、分页、测量、选择、展开等状态，经 Context 交给平台 renderer 渲染。
 * 本身不含滚动逻辑——Web 走单容器原生滚动，App 走横向 ScrollView + FlashList。
 */
export function DataTable<T, D = unknown>({
  data,
  columns,
  keyExtractor,
  remeasureKey,
  height,
  maxHeight,
  striped,
  stripeColors,
  highlightOnRowPress,
  highlightColor,
  onRowPress,
  rowSelection,
  stickyHeader = true,
  ref,
  onSort,
  currentSort,
  renderSortIcon,
  pagination,
  ListHeaderComponent,
  ListFooterComponent,
  ListEmptyComponent,
  expandedRowType = 'custom',
  expandedRowStyle,
  expandAnimationDuration = 200,
  renderExpandedRow,
  onExpandFetch,
  getSubTable,
  isExpandedDataEmpty,
  renderExpandedLoading,
  renderExpandedError,
  renderExpandedEmpty,
  subTableSyncScroll = true,
  subTableSyncFixedColumns = true,
  border,
  theme,
  style,
  headerStyle,
  headerTextStyle,
  rowStyle,
  cellStyle,
  cellTextStyle,
}: DataTableProps<T, D>) {
  const mergedTheme = useMemo(() => resolveTheme(theme), [theme]);

  const [containerWidth, setContainerWidth] = useState(0);
  const handleContainerLayout = useCallback((e: LayoutChangeEvent) => {
    setContainerWidth(e.nativeEvent.layout.width);
  }, []);

  const paging = usePagination(data, pagination);
  const pageRows = paging.pageRows;

  // ---- 列装配与测量 ----
  const hasSelection = rowSelection != null;
  const selectionPosition = rowSelection?.position ?? 'first';
  const mergeInto = rowSelection?.mergeIntoDataIndex;
  const { columns: mergedColumns, mergeIntoDataIndex } = useMemo(
    () =>
      mergeColumns(
        columns,
        hasSelection ? { position: selectionPosition, mergeIntoDataIndex: mergeInto } : null,
      ),
    [columns, hasSelection, selectionPosition, mergeInto],
  );
  const autoColumns = useMemo(
    () =>
      mergedColumns
        .map((col, i) => ({ col, key: columnKey(col, i) }))
        .filter(({ col }) => col.width == null),
    [mergedColumns],
  );
  const measure = useColumnMeasure({
    data: pageRows,
    keyExtractor,
    autoColumns,
    remeasureKey,
    selectionSignature: hasSelection ? `sel:${mergeIntoDataIndex ?? '__column__'}` : 'none',
  });
  const layout = useMemo(
    () =>
      resolveColumnLayout(
        mergedColumns,
        measure.measuredWidths,
        containerWidth,
        mergeIntoDataIndex,
      ),
    [mergedColumns, measure.measuredWidths, containerWidth, mergeIntoDataIndex],
  );

  const borderStyles = useMemo(
    () => resolveBorder(border, mergedTheme.line, StyleSheet.hairlineWidth),
    [border, mergedTheme.line],
  );

  // ---- 行选择 / 展开 / 排序 ----
  const selection = useRowSelection({ data, pageRows, keyExtractor, rowSelection });
  const expandable =
    expandedRowType === 'sub-table' ? getSubTable != null : renderExpandedRow != null;
  const expand = useExpandable<T, D>({
    expandedRowType,
    onExpandFetch,
    data: pageRows,
    keyExtractor,
    onFetchStart: measure.invalidateSubMeasured,
  });
  const handleSortPress = useCallback(
    (dataIndex: string) => {
      onSort?.({ dataIndex, order: nextSortOrder(sortOrderOf(currentSort, dataIndex)) });
    },
    [onSort, currentSort],
  );

  // ---- 命令式句柄：选择方法本地实现，滚动方法转发给 renderer ----
  const rendererRef = useRef<TableRendererHandle>(null);
  useImperativeHandle(
    ref,
    (): DataTableHandle => ({
      selectAll: selection.selectAll,
      clearSelection: selection.clearSelection,
      scrollToTop: (animated = false) => rendererRef.current?.scrollToTop(animated),
      scrollToIndex: (index, animated = false) =>
        rendererRef.current?.scrollToIndex(index, animated),
      scrollToEnd: (animated = false) => rendererRef.current?.scrollToEnd(animated),
      scrollToLeft: () => rendererRef.current?.scrollToLeft(),
    }),
    [selection.selectAll, selection.clearSelection],
  );

  // 翻页回到顶部
  const currentPage = paging.state.current;
  const lastPage = useRef(currentPage);
  useEffect(() => {
    if (lastPage.current === currentPage) return;
    lastPage.current = currentPage;
    rendererRef.current?.scrollToTop(false);
  }, [currentPage]);

  // ---- 共享配置 ----
  const rowBackground = backgroundOf(rowStyle, mergedTheme.rowBg);
  const headerBackground = backgroundOf(headerStyle, mergedTheme.headerBg);
  const stripe = useMemo<[string, string] | null>(
    () => (striped ? (stripeColors ?? [mergedTheme.rowBg, mergedTheme.headerBg]) : null),
    [striped, stripeColors, mergedTheme.rowBg, mergedTheme.headerBg],
  );
  const pressHighlight = highlightOnRowPress
    ? (highlightColor ?? mergedTheme.primaryLight)
    : undefined;

  const renderCheckbox = rowSelection?.renderCheckbox;
  const renderHeaderCheckbox = rowSelection?.renderHeaderCheckbox;
  const checkboxAlign = rowSelection?.checkboxAlign;
  const getCheckboxProps = rowSelection?.getCheckboxProps;

  const config = useMemo<TableConfig<T>>(
    () => ({
      layout,
      containerWidth,
      border: borderStyles,
      cellStyle,
      cellTextStyle,
      rowStyle,
      rowBackground,
      headerStyle,
      headerTextStyle,
      headerBackground,
      stripeColors: stripe,
      highlightColor: pressHighlight,
      onRowPress,
      expandable,
      expandAnimationDuration,
      onToggleExpand: expand.handleToggleExpand,
      selection: hasSelection
        ? {
            renderCheckbox,
            renderHeaderCheckbox,
            checkboxAlign,
            getCheckboxProps,
            onToggle: selection.handleToggleSelect,
          }
        : null,
      expansion: {
        type: expandedRowType,
        style: expandedRowStyle,
        renderExpandedRow: renderExpandedRow as
          | ((record: T, index: number, widths: number[], subData?: unknown) => ReactNode)
          | undefined,
        getSubTable: getSubTable as
          ((record: T, index: number, subData: unknown) => SubTableSpec) | undefined,
        hasFetch: onExpandFetch != null,
        isEmpty: isExpandedDataEmpty as ((subData: unknown) => boolean) | undefined,
        renderLoading: renderExpandedLoading,
        renderError: renderExpandedError,
        renderEmpty: renderExpandedEmpty,
        syncScroll: subTableSyncScroll,
        syncFixedColumns: subTableSyncFixedColumns,
        onRetry: expand.handleRetryFetch,
        onSubMeasured: measure.handleSubMeasured,
      },
      renderSortIcon,
      onSortPress: handleSortPress,
    }),
    [
      layout,
      containerWidth,
      borderStyles,
      cellStyle,
      cellTextStyle,
      rowStyle,
      rowBackground,
      headerStyle,
      headerTextStyle,
      headerBackground,
      stripe,
      pressHighlight,
      onRowPress,
      expandable,
      expandAnimationDuration,
      expand.handleToggleExpand,
      expand.handleRetryFetch,
      hasSelection,
      renderCheckbox,
      renderHeaderCheckbox,
      checkboxAlign,
      getCheckboxProps,
      selection.handleToggleSelect,
      expandedRowType,
      expandedRowStyle,
      renderExpandedRow,
      getSubTable,
      onExpandFetch,
      isExpandedDataEmpty,
      renderExpandedLoading,
      renderExpandedError,
      renderExpandedEmpty,
      subTableSyncScroll,
      subTableSyncFixedColumns,
      measure.handleSubMeasured,
      renderSortIcon,
      handleSortPress,
    ],
  );

  const headerState = useMemo<HeaderState>(
    () => ({
      allChecked: selection.allChecked,
      someChecked: selection.someChecked,
      selectionDisabled: selection.selectableCount === 0,
      onToggleAll: selection.handleToggleAll,
      currentSort,
    }),
    [
      selection.allChecked,
      selection.someChecked,
      selection.selectableCount,
      selection.handleToggleAll,
      currentSort,
    ],
  );

  const rowState = useMemo<RowStateSource<T, D>>(
    () => ({
      selectedSet: selection.selectedSet,
      selectionDisabledOf: getCheckboxProps
        ? (item) => getCheckboxProps(item)?.disabled
        : undefined,
      expandedKeys: expand.expandedKeys,
      asyncState: expand.asyncState,
      subMeasuredKeys: measure.subMeasuredKeys,
    }),
    [
      selection.selectedSet,
      getCheckboxProps,
      expand.expandedKeys,
      expand.asyncState,
      measure.subMeasuredKeys,
    ],
  );

  const listHeader = useMemo(
    () => fixedPanel(renderNode(ListHeaderComponent)),
    [ListHeaderComponent],
  );
  const listFooter = useMemo(
    () => fixedPanel(renderNode(ListFooterComponent)),
    [ListFooterComponent],
  );
  const listEmpty = useMemo(
    () => (pageRows.length === 0 ? fixedPanel(renderNode(ListEmptyComponent)) : null),
    [pageRows.length, ListEmptyComponent],
  );

  const sizeStyle = useMemo(() => resolveTableSize(height, maxHeight).style, [height, maxHeight]);

  const rendererProps = {
    ref: rendererRef,
    rows: measure.displayData,
    rowKeys: measure.displayKeys,
    rowState,
    stickyHeader,
    listHeader,
    listFooter,
    listEmpty,
  };

  return (
    <DataTableThemeProvider value={mergedTheme}>
      <TableConfigProvider value={config as TableConfig<unknown>}>
        <HeaderStateProvider value={headerState}>
          <View
            style={[sizeStyle, styles.container, borderStyles.outer, style]}
            onLayout={handleContainerLayout}
          >
            {IS_WEB ? (
              <WebTable<T, D> {...rendererProps} />
            ) : (
              <NativeTable<T, D> {...rendererProps} />
            )}
            {paging.enabled && !paging.hidden ? (
              <Pagination state={paging.state} config={paging.config} onChange={paging.setPage} />
            ) : null}
            {measure.pendingGhost ? (
              <GhostMeasurer
                key={measure.pendingGhost.key}
                entries={measure.pendingGhost.entries}
                columns={autoColumns}
                onMeasured={measure.pendingGhost.onMeasured}
              />
            ) : null}
            {measure.remeasureGhost ? (
              <GhostMeasurer
                key={measure.remeasureGhost.key}
                entries={measure.remeasureGhost.entries}
                columns={autoColumns}
                onMeasured={measure.remeasureGhost.onMeasured}
              />
            ) : null}
          </View>
        </HeaderStateProvider>
      </TableConfigProvider>
    </DataTableThemeProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});
