import { useCallback, useEffect, useRef } from 'react';
import type { LayoutChangeEvent } from 'react-native';

import { collectCellWidth, createWidthCollector } from '../core/width-collection';
import { useLatest } from './use-latest';

/**
 * 离屏测量收集器：逐格 onLayout 收集各列真实宽度，测满 expected 格后一次性回调。
 * expected 为 0 时立即放行，避免门控卡住。
 */
export function useWidthCollector(
  expected: number,
  onMeasured: (widths: Record<string, number>) => void,
) {
  const stateRef = useRef(createWidthCollector());
  const onMeasuredRef = useLatest(onMeasured);

  useEffect(() => {
    if (expected === 0 && !stateRef.current.done) {
      stateRef.current.done = true;
      onMeasuredRef.current({});
    }
  }, [expected, onMeasuredRef]);

  return useCallback(
    (colKey: string, cellId: string, e: LayoutChangeEvent) => {
      const state = stateRef.current;
      if (collectCellWidth(state, colKey, cellId, e.nativeEvent.layout.width, expected)) {
        onMeasuredRef.current(state.widths);
      }
    },
    [expected, onMeasuredRef],
  );
}
