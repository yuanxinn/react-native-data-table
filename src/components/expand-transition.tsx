import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

export interface ExpandTransitionProps {
  expanded: boolean;
  /** 动画时长（ms）；<= 0 直接挂载 / 卸载 */
  duration: number;
  children: ReactNode;
}

type Phase = 'idle' | 'expanding' | 'collapsing';

const easing = Easing.inOut(Easing.cubic);

/**
 * 展开区过渡：高度从 0 展到内容自然高并淡入，折叠反向收起、播完再卸载。高度与透明度都由
 * reanimated 在 UI 线程驱动，三端一致且不占用 JS 线程。
 *
 * 展开动画期间内容层绝对定位：Yoga 会把普通子节点钳制到定高父容器内，放在 0 高的裁剪容器里
 * 量到的永远是 0；绝对定位不受该约束，能量出真实内容高。动画结束后回到常规流并把高度放开为
 * auto，之后内容高度变化（loading → 子表落地）正常回流。折叠时内容留在流内、冻结测量值即可。
 */
export function ExpandTransition({ expanded, duration, children }: ExpandTransitionProps) {
  const [rendered, setRendered] = useState(expanded);
  const [settled, setSettled] = useState(expanded);
  const progress = useSharedValue(expanded ? 1 : 0);
  const animating = useSharedValue(false);
  const contentHeight = useSharedValue(0);
  const phase = useRef<Phase>('idle');
  const measured = useRef(expanded);
  const expandedRef = useRef(expanded);

  // 展开时子树必须先挂上才能量高；关闭动画时同步切换终态
  const [prevExpanded, setPrevExpanded] = useState(expanded);
  if (expanded !== prevExpanded) {
    setPrevExpanded(expanded);
    if (expanded) {
      setRendered(true);
      if (duration <= 0) setSettled(true);
    } else if (duration <= 0) {
      setRendered(false);
      setSettled(false);
    }
  }

  const finishExpand = useCallback(() => {
    phase.current = 'idle';
    setSettled(true);
  }, []);
  const finishCollapse = useCallback(() => {
    phase.current = 'idle';
    setRendered(false);
    setSettled(false);
  }, []);

  const runTo = useCallback(
    (to: 0 | 1) => {
      cancelAnimation(progress);
      animating.set(true);
      // 中断续播（折叠中途重新展开等）按剩余行程折算时长，保持速度感一致
      const remaining = duration * Math.abs(to - progress.get());
      progress.set(
        withTiming(to, { duration: remaining, easing }, (finished) => {
          'worklet';
          if (!finished) return;
          if (to === 1) scheduleOnRN(finishExpand);
          else scheduleOnRN(finishCollapse);
        }),
      );
    },
    [animating, duration, finishCollapse, finishExpand, progress],
  );

  useEffect(() => {
    if (expanded === expandedRef.current) return;
    expandedRef.current = expanded;
    if (duration <= 0) {
      cancelAnimation(progress);
      progress.set(expanded ? 1 : 0);
      animating.set(false);
      phase.current = 'idle';
      return;
    }
    if (expanded) {
      phase.current = 'expanding';
      if (measured.current) runTo(1);
    } else {
      phase.current = 'collapsing';
      runTo(0);
    }
  }, [expanded, duration, runTo, progress, animating]);

  // 内容层回到流内之后再把高度放开为 auto；顺序反了会有一帧 0 高
  useLayoutEffect(() => {
    if (settled) animating.set(false);
  }, [settled, animating]);

  const handleLayout = useCallback(
    (e: LayoutChangeEvent) => {
      // 折叠中内容层留在流内被父容器压缩，量到的不是自然高
      if (phase.current === 'collapsing') return;
      contentHeight.set(e.nativeEvent.layout.height);
      if (!measured.current) {
        measured.current = true;
        if (phase.current === 'expanding') runTo(1);
      }
    },
    [contentHeight, runTo],
  );

  const clipStyle = useAnimatedStyle(
    () =>
      animating.get()
        ? { height: progress.get() * contentHeight.get(), opacity: progress.get() }
        : { height: 'auto', opacity: 1 },
    [],
  );

  if (!rendered) return null;

  return (
    <Animated.View style={[styles.clip, clipStyle]}>
      <View style={settled ? undefined : styles.floating} onLayout={handleLayout}>
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: {
    // Web 用 clip 而非 hidden：hidden 会让容器成为 sticky 的参照物，动画期间子表固定列失效
    overflow: Platform.OS === 'web' ? ('clip' as 'hidden') : 'hidden',
  },
  floating: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
});
