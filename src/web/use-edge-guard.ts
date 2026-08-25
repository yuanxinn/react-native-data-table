import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

import { domNode } from './dom';
import { HorizontalEdgeGuard } from './edge-guard';

/** 已被更深层滚动器认领的 touchstart：外层不再跟踪这根手指，否则会把子表的正常横滚也拦掉 */
const claimed = new WeakSet<Event>();

/**
 * 把横向边缘守卫接到滚动容器：touchmove 必须是非 passive 监听才能 preventDefault。
 * 不 stopPropagation——react-native-web 的响应者系统靠 document 上的触摸事件取消行按压。
 */
export function useEdgeGuard(scrollerRef: RefObject<unknown>) {
  const [guard] = useState(
    () =>
      new HorizontalEdgeGuard(() => {
        const el = domNode(scrollerRef);
        return el
          ? { scrollLeft: el.scrollLeft, maxScrollLeft: el.scrollWidth - el.clientWidth }
          : null;
      }),
  );

  useEffect(() => {
    const el = domNode(scrollerRef);
    if (!el) return;
    const onStart = (e: TouchEvent) => {
      if (claimed.has(e)) return;
      claimed.add(e);
      const touches = e.changedTouches;
      for (let i = 0; i < touches.length; i += 1) {
        guard.start(touches[i].identifier, touches[i].clientX, touches[i].clientY);
      }
    };
    const onMove = (e: TouchEvent) => {
      const touches = e.changedTouches;
      for (let i = 0; i < touches.length; i += 1) {
        if (guard.move(touches[i].identifier, touches[i].clientX, touches[i].clientY)) {
          if (e.cancelable) e.preventDefault();
          return;
        }
      }
    };
    const onEnd = (e: TouchEvent) => {
      const touches = e.changedTouches;
      for (let i = 0; i < touches.length; i += 1) guard.end(touches[i].identifier);
    };
    const onCancel = () => guard.cancel();

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onCancel);
      guard.cancel();
    };
  }, [guard, scrollerRef]);
}
