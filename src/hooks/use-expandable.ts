import { useCallback, useRef, useState } from 'react';

import { useLatest } from './use-latest';

export type SubStatus = 'loading' | 'error' | 'done';

export interface AsyncEntry<D> {
  status: SubStatus;
  data?: D;
  error?: unknown;
}

/**
 * 展开行状态 + 子表异步取数：展开集合、按行 key 缓存的取数状态、重试。
 * 回调恒稳定（行组件 memo 依赖），最新 props 经 ref 读取。
 */
export function useExpandable<T, D>({
  expandedRowType,
  onExpandFetch,
  data,
  keyExtractor,
  onFetchStart,
}: {
  expandedRowType: 'custom' | 'sub-table';
  onExpandFetch?: (record: T, index: number) => Promise<D>;
  data: T[];
  keyExtractor: (item: T, index: number) => string;
  /** 每次触发取数时回调（父表借此作废该行的子表列宽测量） */
  onFetchStart?: (key: string) => void;
}) {
  const [expandedKeys, setExpandedKeys] = useState<ReadonlySet<string>>(() => new Set());
  const [asyncState, setAsyncState] = useState<Record<string, AsyncEntry<D>>>({});

  const latest = useLatest({
    expandedRowType,
    onExpandFetch,
    data,
    keyExtractor,
    expandedKeys,
    asyncState,
    onFetchStart,
  });

  // key → 行下标，按当前 data 惰性建表
  const keyIndexRef = useRef<{ data: T[]; map: Map<string, number> } | null>(null);
  const getRowIndex = useCallback(
    (key: string): number => {
      const { data: rows, keyExtractor: getKey } = latest.current;
      let cache = keyIndexRef.current;
      if (!cache || cache.data !== rows) {
        const map = new Map<string, number>();
        rows.forEach((item, i) => map.set(getKey(item, i), i));
        cache = { data: rows, map };
        keyIndexRef.current = cache;
      }
      return cache.map.get(key) ?? -1;
    },
    [latest],
  );

  const fetchSub = useCallback(
    (key: string) => {
      const { onExpandFetch: fetch, data: rows, onFetchStart: onStart } = latest.current;
      const index = getRowIndex(key);
      if (!fetch || index < 0) return;
      setAsyncState((prev) => ({ ...prev, [key]: { status: 'loading' } }));
      onStart?.(key);
      fetch(rows[index], index).then(
        (result) => setAsyncState((prev) => ({ ...prev, [key]: { status: 'done', data: result } })),
        (error) => setAsyncState((prev) => ({ ...prev, [key]: { status: 'error', error } })),
      );
    },
    [getRowIndex, latest],
  );

  const handleToggleExpand = useCallback(
    (key: string) => {
      const {
        expandedKeys: expanded,
        expandedRowType: type,
        onExpandFetch: fetch,
        asyncState: cache,
      } = latest.current;
      const wasExpanded = expanded.has(key);
      setExpandedKeys((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
      if (!wasExpanded && type === 'sub-table' && fetch && !cache[key]) fetchSub(key);
    },
    [fetchSub, latest],
  );

  const handleRetryFetch = useCallback((key: string) => fetchSub(key), [fetchSub]);

  return { expandedKeys, asyncState, handleToggleExpand, handleRetryFetch };
}
