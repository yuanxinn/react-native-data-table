import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { FixedGroupProps } from '../components/fixed-group';
import { useNativeScroll } from './scroll-context';

/**
 * 左固定组随横向偏移平移 scrollX，视觉上钉在视口左缘；
 * 右固定组平移 scrollX - maxScroll：偏移为 0 时整体左移 maxScroll 钉在右缘，滚到最右回到自然位置。
 */
export function NativeFixedGroup({ side, backgroundColor, header, children }: FixedGroupProps) {
  const { scrollX, maxScroll } = useNativeScroll();
  const animatedStyle = useAnimatedStyle(() => {
    const x = Math.min(Math.max(scrollX.get(), 0), maxScroll);
    return { transform: [{ translateX: side === 'left' ? x : x - maxScroll }] };
  }, [side, maxScroll]);
  return (
    <Animated.View
      style={[styles.group, { backgroundColor, zIndex: header ? 3 : 2 }, animatedStyle]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
  },
});
