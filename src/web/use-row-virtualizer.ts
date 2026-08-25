import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type { RefObject } from 'react';
import type { LayoutChangeEvent } from 'react-native';

import { domNode } from './dom';
import { RowVirtualizerEngine } from './row-virtualizer-engine';
import type { ScrollerAdapter } from './row-virtualizer-engine';

function domScroller(el: HTMLElement): ScrollerAdapter {
  return {
    get scrollTop() {
      return el.scrollTop;
    },
    get maxScrollTop() {
      return el.scrollHeight - el.clientHeight;
    },
    scrollBy(delta) {
      el.scrollTop += delta;
    },
    scrollTo(top, animated) {
      el.scrollTo({ top, behavior: animated ? 'smooth' : 'auto' });
    },
  };
}

/** 把虚拟化引擎接到 React：passive scroll 监听、快照订阅、数据变化同步重算 */
export function useRowVirtualizer(scrollerRef: RefObject<unknown>, rowKeys: string[]) {
  const [engine] = useState(
    () =>
      new RowVirtualizerEngine(() => {
        const el = domNode(scrollerRef);
        return el ? domScroller(el) : null;
      }),
  );
  const snapshot = useSyncExternalStore(engine.subscribe, engine.getSnapshot, engine.getSnapshot);

  // 数据换了必须在绘制前重算，否则会渲染越界下标
  useLayoutEffect(() => {
    engine.setRows(rowKeys);
  }, [engine, rowKeys]);

  useEffect(() => {
    const el = domNode(scrollerRef);
    if (!el) return;
    const onScroll = () => engine.handleScroll(el.scrollTop);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [engine, scrollerRef]);

  useEffect(() => engine.dispose, [engine]);

  const onViewportLayout = useCallback(
    (e: LayoutChangeEvent) => engine.setViewport(e.nativeEvent.layout.height),
    [engine],
  );

  // 快照可能比新数据晚一帧，过滤掉越界槽位
  const count = rowKeys.length;
  const slots = useMemo(() => snapshot.slots.filter((s) => s.rowIndex < count), [snapshot, count]);

  return {
    slots,
    paddingTop: snapshot.paddingTop,
    paddingBottom: snapshot.paddingBottom,
    onViewportLayout,
    setBodyOffset: engine.setBodyOffset,
    measureRow: engine.measureRow,
    scrollTo: engine.scrollTo,
    scrollToIndex: engine.scrollToIndex,
    scrollToEnd: engine.scrollToEnd,
  };
}
