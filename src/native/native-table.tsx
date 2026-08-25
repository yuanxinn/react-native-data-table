import { FlashList } from '@shopify/flash-list';
import type { FlashListRef, ListRenderItemInfo } from '@shopify/flash-list';
import { useCallback, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedRef,
  useAnimatedScrollHandler,
  useSharedValue,
} from 'react-native-reanimated';

import { HeaderRow } from '../components/header-row';
import { useTableConfig } from '../components/table-config';
import { renderTableRow } from '../components/table-row';
import type { TableRendererProps } from '../renderer-types';
import { NativeScrollProvider } from './scroll-context';

/** 吸顶表头哨兵：注入 FlashList 首位，走 stickyHeaderIndices=[0] 原生吸顶 */
const HEADER_SENTINEL = '__DATA_TABLE_HEADER__';
type ListItem<T> = T | typeof HEADER_SENTINEL;

/**
 * App 端：外层唯一的横向 Animated.ScrollView 驱动横向偏移（写入 UI 线程 shared value），
 * 纵向交给 FlashList v2 虚拟化；固定列组按 shared value 做 translateX 跟随。
 */
export function NativeTable<T, D>({
  ref,
  rows,
  rowKeys,
  rowState,
  stickyHeader,
  listHeader,
  listFooter,
  listEmpty,
}: TableRendererProps<T, D>) {
  const { layout, containerWidth } = useTableConfig<T>();

  const scrollX = useSharedValue(0);
  // 容器未测出前按 0 处理，避免首帧固定列漂移
  const maxScroll = containerWidth > 0 ? Math.max(0, layout.totalWidth - containerWidth) : 0;
  const scrollState = useMemo(() => ({ scrollX, maxScroll }), [scrollX, maxScroll]);
  const onHorizontalScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.set(event.contentOffset.x);
    },
  });

  const horizontalRef = useAnimatedRef<Animated.ScrollView>();
  const listRef = useRef<FlashListRef<ListItem<T>>>(null);

  useImperativeHandle(
    ref,
    () => ({
      scrollToTop: (animated) => listRef.current?.scrollToOffset({ offset: 0, animated }),
      // +1 跳过表头哨兵
      scrollToIndex: (index, animated) =>
        listRef.current?.scrollToIndex({ index: index + 1, animated }),
      scrollToEnd: (animated) => listRef.current?.scrollToEnd({ animated }),
      scrollToLeft: () => horizontalRef.current?.scrollTo({ x: 0, animated: false }),
    }),
    [horizontalRef],
  );

  const listData = useMemo(() => [HEADER_SENTINEL, ...rows] as ListItem<T>[], [rows]);
  const keyExtractor = useCallback(
    (_item: ListItem<T>, index: number) => (index === 0 ? HEADER_SENTINEL : rowKeys[index - 1]),
    [rowKeys],
  );
  // 表头与数据行结构不同，分池回收
  const getItemType = useCallback(
    (item: ListItem<T>) => (item === HEADER_SENTINEL ? 'header' : 'row'),
    [],
  );
  const source = useMemo(() => ({ rows, rowKeys, rowState }), [rows, rowKeys, rowState]);
  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<ListItem<T>>) =>
      item === HEADER_SENTINEL ? <HeaderRow /> : renderTableRow<T, D>(source, index - 1),
    [source],
  );

  // 哨兵行使 data 恒非空，FlashList 自身空态永不触发，空态并入 footer
  const footer = useMemo(
    () =>
      listEmpty || listFooter ? (
        <>
          {listEmpty}
          {listFooter}
        </>
      ) : null,
    [listEmpty, listFooter],
  );

  return (
    <NativeScrollProvider value={scrollState}>
      <Animated.ScrollView
        ref={horizontalRef}
        style={styles.horizontal}
        contentContainerStyle={styles.fill}
        horizontal
        bounces={false}
        directionalLockEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onHorizontalScroll}
      >
        <View style={[styles.fill, { width: layout.totalWidth }]}>
          <FlashList
            ref={listRef}
            data={listData}
            renderItem={renderItem}
            keyExtractor={keyExtractor}
            getItemType={getItemType}
            stickyHeaderIndices={stickyHeader ? [0] : undefined}
            extraData={rowState}
            nestedScrollEnabled
            ListHeaderComponent={listHeader}
            ListFooterComponent={footer}
          />
        </View>
      </Animated.ScrollView>
    </NativeScrollProvider>
  );
}

const styles = StyleSheet.create({
  horizontal: {
    flex: 1,
  },
  fill: {
    height: '100%',
  },
});
