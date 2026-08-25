import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ViewStyle } from 'react-native';

import type { AsyncEntry } from '../hooks/use-expandable';
import { useDataTableTheme } from '../theme';
import { FixedPanel } from './fixed-panel';
import { IndependentScroller } from './independent-scroller';
import { SubTable, SubTableMeasurer } from './sub-table';
import { useTableConfig } from './table-config';

function isEmptyDefault(subData: unknown): boolean {
  return subData == null || (Array.isArray(subData) && subData.length === 0);
}

export interface ExpandedAreaProps<T, D> {
  item: T;
  index: number;
  itemKey: string;
  /** 本行异步状态；custom 模式或未配置取数时为 undefined */
  async?: AsyncEntry<D>;
  /** 子表列宽是否已测：测完才上屏，避免列宽闪跳 */
  subMeasured: boolean;
}

/**
 * 展开区：custom 模式渲染固定详情面板；sub-table 模式按取数状态渲染
 * loading / error / empty 固定面板或联动子表。折叠即卸载，独立横滚状态随之重置。
 */
export function ExpandedArea<T, D>({
  item,
  index,
  itemKey,
  async,
  subMeasured,
}: ExpandedAreaProps<T, D>) {
  const { expansion, layout, border } = useTableConfig<T>();
  const theme = useDataTableTheme();

  const base = [{ backgroundColor: theme.headerBg }, border.row, expansion.style];
  const panelBackground =
    (StyleSheet.flatten(expansion.style) as ViewStyle | undefined)?.backgroundColor?.toString() ??
    theme.headerBg;
  const widths = layout.widths;
  const panel = (node: ReactNode) => <FixedPanel style={base}>{node}</FixedPanel>;

  if (expansion.type === 'custom') {
    return panel(expansion.renderExpandedRow?.(item, index, widths, async?.data));
  }

  if (async?.status === 'loading') {
    return panel(expansion.renderLoading?.(widths) ?? <DefaultLoading />);
  }
  if (async?.status === 'error') {
    const retry = () => expansion.onRetry(itemKey);
    return panel(
      expansion.renderError?.(async.error, retry, widths) ?? <DefaultError onRetry={retry} />,
    );
  }

  const subData = async?.data;
  const spec = expansion.getSubTable?.(item, index, subData);
  const dataEmpty = expansion.hasFetch
    ? expansion.isEmpty
      ? expansion.isEmpty(subData)
      : isEmptyDefault(subData)
    : false;
  if (!spec || spec.rows.length === 0 || dataEmpty) {
    return panel(expansion.renderEmpty?.(widths) ?? <DefaultEmpty />);
  }

  if (!subMeasured) {
    return (
      <>
        {panel(expansion.renderLoading?.(widths) ?? <DefaultLoading />)}
        <SubTableMeasurer spec={spec} onMeasured={(w) => expansion.onSubMeasured(itemKey, w)} />
      </>
    );
  }

  const table = <SubTable spec={spec} fixedBackground={panelBackground} />;
  if (expansion.syncScroll) {
    return <View style={[base, { width: layout.totalWidth }]}>{table}</View>;
  }
  return (
    <IndependentScroller contentWidth={layout.totalWidth} style={base}>
      {table}
    </IndependentScroller>
  );
}

function DefaultLoading() {
  const theme = useDataTableTheme();
  return (
    <View style={styles.panel}>
      <ActivityIndicator color={theme.primary} />
    </View>
  );
}

function DefaultError({ onRetry }: { onRetry: () => void }) {
  const theme = useDataTableTheme();
  return (
    <Pressable accessibilityRole="button" style={styles.panel} onPress={onRetry}>
      <Text style={[styles.panelText, { color: theme.textSecondary }]}>加载失败，点击重试</Text>
    </Pressable>
  );
}

function DefaultEmpty() {
  const theme = useDataTableTheme();
  return (
    <View style={styles.panel}>
      <Text style={[styles.panelText, { color: theme.textSecondary }]}>暂无数据</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  panelText: {
    fontSize: 13,
  },
});
