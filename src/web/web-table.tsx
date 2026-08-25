import { memo, useCallback, useImperativeHandle, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';

import { HeaderRow } from '../components/header-row';
import { useTableConfig } from '../components/table-config';
import { renderTableRow } from '../components/table-row';
import type { TableRendererProps } from '../renderer-types';
import { STICKY_TOP, domNode, webStyle } from './dom';
import { useEdgeGuard } from './use-edge-guard';
import { useRowVirtualizer } from './use-row-virtualizer';

/**
 * 槽位容器：以 CSS order 决定视觉顺序，DOM 顺序保持槽位顺序不动，
 * 窗口平移时 React 只改内容不搬节点。高度经 onLayout 回填到虚拟化索引。
 */
const RowSlot = memo(function RowSlot({
  rowIndex,
  onMeasure,
  children,
}: {
  rowIndex: number;
  onMeasure: (rowIndex: number, height: number) => void;
  children: ReactNode;
}) {
  const handleLayout = useCallback(
    (e: LayoutChangeEvent) => onMeasure(rowIndex, e.nativeEvent.layout.height),
    [onMeasure, rowIndex],
  );
  return (
    <View style={webStyle({ order: rowIndex })} onLayout={handleLayout}>
      {children}
    </View>
  );
});

/**
 * Web 端：唯一的原生滚动容器同时承担横纵滚动，表头 sticky 吸顶、固定列组 sticky 钉边，
 * 两轴都由浏览器合成器驱动；纵向只做行窗口化。滚动过程中没有任何 JS 状态更新。
 */
export function WebTable<T, D>({
  ref,
  rows,
  rowKeys,
  rowState,
  stickyHeader,
  listHeader,
  listFooter,
  listEmpty,
}: TableRendererProps<T, D>) {
  const { layout } = useTableConfig<T>();
  const scrollerRef = useRef<View>(null);
  const virtualizer = useRowVirtualizer(scrollerRef, rowKeys);
  useEdgeGuard(scrollerRef);

  const listHeaderHeight = useRef(0);
  const headerHeight = useRef(0);
  const syncBodyOffset = useCallback(() => {
    virtualizer.setBodyOffset(
      listHeaderHeight.current + headerHeight.current,
      stickyHeader ? headerHeight.current : 0,
    );
  }, [virtualizer, stickyHeader]);
  const onListHeaderLayout = useCallback(
    (e: LayoutChangeEvent) => {
      listHeaderHeight.current = e.nativeEvent.layout.height;
      syncBodyOffset();
    },
    [syncBodyOffset],
  );
  const onHeaderLayout = useCallback(
    (e: LayoutChangeEvent) => {
      headerHeight.current = e.nativeEvent.layout.height;
      syncBodyOffset();
    },
    [syncBodyOffset],
  );

  useImperativeHandle(
    ref,
    () => ({
      scrollToTop: (animated) => virtualizer.scrollTo(0, animated),
      scrollToIndex: virtualizer.scrollToIndex,
      scrollToEnd: virtualizer.scrollToEnd,
      scrollToLeft: () => {
        const el = domNode(scrollerRef);
        if (el) el.scrollLeft = 0;
      },
    }),
    [virtualizer],
  );

  const source = useMemo(() => ({ rows, rowKeys, rowState }), [rows, rowKeys, rowState]);

  return (
    <View
      ref={scrollerRef}
      role="table"
      style={scrollerStyle}
      onLayout={virtualizer.onViewportLayout}
    >
      <View style={{ width: layout.totalWidth }}>
        {listHeader ? <View onLayout={onListHeaderLayout}>{listHeader}</View> : null}
        <View
          role="rowgroup"
          style={stickyHeader ? stickyHeaderStyle : undefined}
          onLayout={onHeaderLayout}
        >
          <HeaderRow />
        </View>
        {listEmpty}
        <View
          role="rowgroup"
          style={[
            styles.body,
            { paddingTop: virtualizer.paddingTop, paddingBottom: virtualizer.paddingBottom },
          ]}
        >
          {virtualizer.slots.map(({ slot, rowIndex }) => (
            <RowSlot key={slot} rowIndex={rowIndex} onMeasure={virtualizer.measureRow}>
              {renderTableRow<T, D>(source, rowIndex)}
            </RowSlot>
          ))}
        </View>
        {listFooter}
      </View>
    </View>
  );
}

const scrollerStyle = webStyle({
  flex: 1,
  overflow: 'auto',
  // none 而非 contain：contain 只断开到页面的滚动链、仍保留容器自身的回弹；none 连回弹 / 发光一起关掉。
  // iOS 对它并不可靠，起手阶段往外拖的边缘回弹另由 useEdgeGuard 拦下
  overscrollBehavior: 'none',
  // 行高回填时由我们自己补偿滚动位置，关闭浏览器的锚定以免双重补偿
  overflowAnchor: 'none',
});

// 表头压在数据行的固定列组（zIndex 2）之上
const stickyHeaderStyle = webStyle({ ...STICKY_TOP, zIndex: 4 });

const styles = StyleSheet.create({
  body: {
    flexDirection: 'column',
  },
});
