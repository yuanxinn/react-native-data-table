import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';

export interface ExpandTransitionProps {
  expanded: boolean;
  /** 动画时长（ms）；<= 0 关闭动画，直接挂载/卸载 */
  duration: number;
  children: React.ReactNode;
}

/** 补间帧间隔（ms），约 60fps */
const FRAME_MS = 16;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * 展开区过渡容器：展开时高度从 0 展到内容自然高并淡入，折叠时反向收起、播完再卸载子树。
 * 内容高度经内层 onLayout 实测（首次展开先按 0 高挂载、测出后起动画）；
 * 动画完成（settled）后高度放开为 auto，使 loading → 子表落地等内容高度变化正常回流。
 * 行被 FlashList 回收复用时由外部以 itemKey 作 key 强制重挂，直接呈现目标态、不播动画。
 *
 * 不用 Animated：新架构（Fabric）下 JS driver 的直改属性通道对 height 等布局属性
 * 不触发 Yoga 重排（实测混用逐帧 state 提交 + Animated 直驱 opacity 在原生端也不动画）。
 * 改为 setTimeout 补间逐帧 setState 提交，高度/透明度都走正常渲染管线，三端行为一致；
 * children 元素引用稳定，每帧仅重渲染裁剪容器本身，展开区子树被 React 协调跳过。
 *
 * 测量层动画期间必须绝对定位：Yoga 会用 at-most 约束把普通子节点钳制到定高父容器
 * 高度内（与 Web 的自然溢出不同），放在 height:0 裁剪容器里的内容量到的恒为 0；
 * 绝对定位子节点不受该约束，可量出真实内容高。settled 后切回常规流，高度放开 auto。
 */
export function ExpandTransition({ expanded, duration, children }: ExpandTransitionProps) {
  // rendered=子树是否挂载；settled=完全展开态（高度 auto，不再由补间驱动）
  const [rendered, setRendered] = useState(expanded);
  const [settled, setSettled] = useState(expanded);
  // 补间进度 0..1（已含缓动），高度 = progress × 实测内容高，透明度 = progress
  const [progress, setProgress] = useState(expanded ? 1 : 0);
  const [contentHeight, setContentHeight] = useState(0);

  const contentHeightRef = useRef<number | null>(null);
  const expandedRef = useRef(expanded);
  const progressRef = useRef(expanded ? 1 : 0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelTween = useCallback(() => {
    if (timerRef.current != null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);
  useEffect(() => cancelTween, [cancelTween]);

  const runTween = useCallback(
    (to: number, onFinished: () => void) => {
      cancelTween();
      const from = progressRef.current;
      // 中断续播（折叠中途重新展开等）：时长按剩余行程折算，保持速度感一致
      const total = duration * Math.abs(to - from);
      if (total <= 0) {
        progressRef.current = to;
        setProgress(to);
        onFinished();
        return;
      }
      const start = Date.now();
      const tick = () => {
        const t = Math.min(1, (Date.now() - start) / total);
        const value = from + (to - from) * easeInOutCubic(t);
        progressRef.current = value;
        setProgress(value);
        if (t < 1) {
          timerRef.current = setTimeout(tick, FRAME_MS);
        } else {
          timerRef.current = null;
          onFinished();
        }
      };
      timerRef.current = setTimeout(tick, FRAME_MS);
    },
    [duration, cancelTween],
  );

  // expanded 翻转时在渲染期同步调整挂载/完成态（React「adjust state during render」模式）
  const [prevExpanded, setPrevExpanded] = useState(expanded);
  if (expanded !== prevExpanded) {
    setPrevExpanded(expanded);
    if (expanded) {
      setRendered(true);
      if (duration <= 0) {
        setSettled(true);
        setProgress(1);
      }
    } else {
      setSettled(false);
      if (duration <= 0) {
        setRendered(false);
        setProgress(0);
      }
    }
  }

  // 补间属于副作用，提交后再起
  useEffect(() => {
    if (expanded === expandedRef.current) return;
    expandedRef.current = expanded;
    if (duration <= 0) {
      cancelTween();
      progressRef.current = expanded ? 1 : 0;
      return;
    }
    if (expanded) {
      // 首次展开高度未测出：先按 0 高挂载，onLayout 回调里再起补间
      if (contentHeightRef.current != null) {
        runTween(1, () => setSettled(true));
      }
    } else {
      runTween(0, () => setRendered(false));
    }
  }, [expanded, duration, cancelTween, runTween]);

  const handleLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const h = e.nativeEvent.layout.height;
      if (h === contentHeightRef.current) return;
      const firstMeasure = contentHeightRef.current == null;
      contentHeightRef.current = h;
      // 状态镜像供渲染使用（settled 期间内容高度变化也随之更新，折叠首帧从真实高度起收）
      setContentHeight(h);
      if (firstMeasure && expandedRef.current && duration > 0) {
        runTween(1, () => setSettled(true));
      }
    },
    [runTween, duration],
  );

  if (!rendered) return null;

  return (
    <View
      style={
        settled
          ? null
          : [styles.clip, { height: Math.round(progress * contentHeight), opacity: progress }]
      }
    >
      <View style={settled ? null : styles.measure} onLayout={handleLayout}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
  },
  // 动画期间脱离父容器高度约束测自然高；left/right 钉边保证与常规流同宽
  measure: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
});
