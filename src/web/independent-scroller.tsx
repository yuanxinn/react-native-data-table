import { useRef } from 'react';
import { View } from 'react-native';

import { FixedPanel } from '../components/fixed-panel';
import type { IndependentScrollerProps } from '../components/independent-scroller';
import { webStyle } from './dom';
import { useEdgeGuard } from './use-edge-guard';

const scrollerStyle = webStyle({
  overflowX: 'auto',
  overflowY: 'hidden',
  // 到边不回弹、不把滚动链给外层；起手阶段的往外拖由 useEdgeGuard 拦下
  overscrollBehaviorX: 'none',
});

/** 固定面板内嵌一个自己的横向滚动容器，内部 sticky 相对这个容器生效 */
export function WebIndependentScroller({
  contentWidth,
  style,
  children,
}: IndependentScrollerProps) {
  const scrollerRef = useRef<View>(null);
  useEdgeGuard(scrollerRef);
  return (
    <FixedPanel style={style}>
      <View ref={scrollerRef} style={scrollerStyle}>
        <View style={{ width: contentWidth }}>{children}</View>
      </View>
    </FixedPanel>
  );
}
