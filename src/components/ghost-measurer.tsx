import { StyleSheet, View } from 'react-native';

import type { GhostEntry } from '../hooks/use-column-measure';
import { useWidthCollector } from '../hooks/use-width-collector';
import { useDataTableTheme } from '../theme';
import type { TableColumn } from '../types';
import {
  composeCellStyle,
  composeHeaderCellStyle,
  renderCellContent,
  renderHeaderContent,
  renderSelectionCell,
  SORT_ICON_WIDTH,
} from './cell';
import { Checkbox } from './checkbox';
import { useTableConfig } from './table-config';

const noop = () => {};

interface GhostMeasurerProps<T> {
  entries: GhostEntry<T>[];
  /** 需要自适应测量的列（未配置 width），附带列缓存 key */
  columns: { col: TableColumn<T>; key: string }[];
  /** 本批全部测完后回调，widths 为每列本批的最大像素宽 */
  onMeasured: (widths: Record<string, number>) => void;
}

/**
 * 离屏测量车道：用真实模板挂载一批数据的单元格（含表头），onLayout 读取自然宽度。
 * 样式链、选择框、排序图标占位都与正式渲染一致，任何影响宽度的样式都必须同步到这里。
 * 父组件用批次签名作 key，换批次整体重挂，内部不处理复用。
 */
export function GhostMeasurer<T>({ entries, columns, onMeasured }: GhostMeasurerProps<T>) {
  const { layout, selection, cellStyle, cellTextStyle, headerTextStyle, border, renderSortIcon } =
    useTableConfig<T>();
  const theme = useDataTableTheme();
  // 每列多测一个表头，保证列宽不小于表头
  const collect = useWidthCollector(columns.length * (entries.length + 1), onMeasured);
  const mergeHost = layout.columns.find((c) => c.mergesSelection)?.col.dataIndex;

  const headerCheckbox = selection?.renderHeaderCheckbox ? (
    selection.renderHeaderCheckbox({ checked: false, indeterminate: false, disabled: false })
  ) : (
    <Checkbox checked={false} onPress={noop} />
  );
  const rowCheckbox = (item: T) =>
    selection?.renderCheckbox ? (
      selection.renderCheckbox(false, item)
    ) : (
      <Checkbox checked={false} onPress={noop} />
    );

  return (
    <View style={ghostStyles.lane} pointerEvents="none" aria-hidden>
      {columns.map(({ col, key: colKey }) => {
        const isHost = selection != null && mergeHost != null && col.dataIndex === mergeHost;
        const headerContent = (
          <View style={styles.headerContent}>
            {renderHeaderContent(col, theme.text, headerTextStyle)}
            {col.sorter ? (
              renderSortIcon ? (
                renderSortIcon(null)
              ) : (
                <View style={styles.sortIconPlaceholder} />
              )
            ) : null}
          </View>
        );
        return (
          <View key={colKey} style={ghostStyles.column}>
            <View
              style={[composeHeaderCellStyle({ col, cellStyle }), border.cell]}
              onLayout={(e) => collect(colKey, `${colKey}:__header__`, e)}
            >
              {isHost
                ? renderSelectionCell({
                    checkbox: headerCheckbox,
                    content: headerContent,
                    align: selection?.checkboxAlign,
                  })
                : headerContent}
            </View>
            {entries.map(({ item, index, key }) => {
              const content = renderCellContent(col, item, index, theme.text, cellTextStyle);
              return (
                <View
                  key={key}
                  style={[
                    composeCellStyle({ col, cellStyle, record: { item, index } }),
                    border.cell,
                  ]}
                  onLayout={(e) => collect(colKey, `${colKey}:${key}`, e)}
                >
                  {isHost
                    ? renderSelectionCell({
                        checkbox: rowCheckbox(item),
                        content,
                        align: selection?.checkboxAlign,
                      })
                    : content}
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

/** 离屏容器：视口外 + 透明，各格按内容自然宽收缩 */
export const ghostStyles = StyleSheet.create({
  lane: {
    position: 'absolute',
    left: -9999,
    top: 0,
    opacity: 0,
    flexDirection: 'row',
  },
  column: {
    alignItems: 'flex-start',
  },
});

const styles = StyleSheet.create({
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sortIconPlaceholder: {
    width: SORT_ICON_WIDTH,
  },
});
