import { useMemo } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';

import { FixedPanel } from '../components/fixed-panel';
import type { IndependentScrollerProps } from '../components/independent-scroller';
import { useTableConfig } from '../components/table-config';
import { NativeScrollProvider } from './scroll-context';

/** 固定面板内嵌独立横向滚动器，内部固定列组读到的是自己的偏移 */
export function NativeIndependentScroller({
  contentWidth,
  style,
  children,
}: IndependentScrollerProps) {
  const { containerWidth } = useTableConfig();
  const scrollX = useSharedValue(0);
  const maxScroll = Math.max(0, contentWidth - (containerWidth || contentWidth));
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.set(event.contentOffset.x);
    },
  });
  const scrollState = useMemo(() => ({ scrollX, maxScroll }), [scrollX, maxScroll]);

  return (
    <FixedPanel style={style}>
      <Animated.ScrollView
        horizontal
        bounces={false}
        directionalLockEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
      >
        <NativeScrollProvider value={scrollState}>
          <View style={{ width: contentWidth }}>{children}</View>
        </NativeScrollProvider>
      </Animated.ScrollView>
    </FixedPanel>
  );
}
