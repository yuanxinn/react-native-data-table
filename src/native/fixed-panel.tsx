import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { FixedPanelProps } from '../components/fixed-panel';
import { useTableConfig } from '../components/table-config';
import { useNativeScroll } from './scroll-context';

/** 视口宽面板：随横向偏移反向补偿，横滑时固定不动 */
export function NativeFixedPanel({ style, children }: FixedPanelProps) {
  const { scrollX, maxScroll } = useNativeScroll();
  const { containerWidth, layout } = useTableConfig();
  const animatedStyle = useAnimatedStyle(
    () => ({ transform: [{ translateX: Math.min(Math.max(scrollX.get(), 0), maxScroll) }] }),
    [maxScroll],
  );
  return (
    <Animated.View style={[{ width: containerWidth || layout.totalWidth }, style, animatedStyle]}>
      {children}
    </Animated.View>
  );
}
