import { useCallback, useEffect, useMemo, useState } from 'react';

import { mergeMaxWidths } from '../core/column-layout';
import { IS_DEV } from '../core/env';
import type { TableColumn } from '../types';

/** 单批离屏测量上限：超过则分批挂载，避免大数据量一次性重帧 */
export const MEASURE_BATCH_SIZE = 200;

export interface GhostEntry<T> {
  item: T;
  /** 在 data 中的下标 */
  index: number;
  key: string;
}

/** 待送离屏测量的一批任务；key 作 React key，换批次整体重挂载 */
export interface GhostBatch<T> {
  key: string;
  entries: GhostEntry<T>[];
  onMeasured: (widths: Record<string, number>) => void;
}

interface RemeasureState<T> {
  entries: GhostEntry<T>[];
  cursor: number;
  /** 各批累计的最大宽度；完成时整体替换（合并取 max 无法让列缩窄） */
  widths: Record<string, number>;
}

/**
 * 列宽测量状态机：
 * - 首测通道（pendingGhost）：新数据先进离屏测量，测完按批放行进入列表；
 * - 原地重测通道（remeasureGhost）：测量签名（remeasureKey + 选择状态 + 自适应列集合）变化时
 *   快照全量数据分批重测，完成后一次性替换列宽，期间行保持上屏；
 * - 子表宽度并入（handleSubMeasured）：展开行的子表测宽后并入父列，subMeasuredKeys 门控子表上屏。
 */
export function useColumnMeasure<T>({
  data,
  keyExtractor,
  autoColumns,
  remeasureKey,
  selectionSignature,
}: {
  data: T[];
  keyExtractor: (item: T, index: number) => string;
  /** 需要自适应测量的列（未配置 width），附带列缓存 key */
  autoColumns: { col: TableColumn<T>; key: string }[];
  remeasureKey?: string | number;
  /** 选择状态签名：合并模式的选择框显隐不改变列 key，必须并入签名才能触发重测 */
  selectionSignature?: string;
}) {
  const needsMeasure = autoColumns.length > 0;

  const rowKeys = useMemo(() => data.map((item, i) => keyExtractor(item, i)), [data, keyExtractor]);

  useEffect(() => {
    if (!IS_DEV) return;
    const seen = new Set<string>();
    const duplicates = new Set<string>();
    rowKeys.forEach((key) => (seen.has(key) ? duplicates.add(key) : seen.add(key)));
    if (duplicates.size > 0) {
      console.warn(
        `[DataTable] keyExtractor 返回重复 key：${[...duplicates].map((k) => `"${k}"`).join('、')}。` +
          '重复 key 会让测量门控永远测不满（对应行永远不上屏），请保证行 key 唯一。',
      );
    }
  }, [rowKeys]);

  const [measuredWidths, setMeasuredWidths] = useState<Record<string, number>>({});
  const [measuredKeys, setMeasuredKeys] = useState<ReadonlySet<string>>(() => new Set());
  const [subMeasuredKeys, setSubMeasuredKeys] = useState<ReadonlySet<string>>(() => new Set());
  const [remeasure, setRemeasure] = useState<RemeasureState<T> | null>(null);

  // 数据更换后清理已不在数据源中的 key，避免集合无限增长（渲染期派生 state）
  const [prevData, setPrevData] = useState(data);
  if (prevData !== data) {
    setPrevData(data);
    if (needsMeasure && measuredKeys.size > 0) {
      const current = new Set(rowKeys);
      const next = new Set<string>();
      measuredKeys.forEach((key) => current.has(key) && next.add(key));
      if (next.size !== measuredKeys.size) setMeasuredKeys(next);
    }
  }

  // 签名变化：已有行上屏则原地重测，否则作废缓存走首测。放在数据清理之后，同一渲染以本段为准
  const signature = `${remeasureKey ?? ''}§${selectionSignature ?? ''}§${autoColumns.map((c) => c.key).join('|')}`;
  const [prevSignature, setPrevSignature] = useState(signature);
  if (prevSignature !== signature) {
    setPrevSignature(signature);
    setSubMeasuredKeys((prev) => (prev.size > 0 ? new Set() : prev));
    if (needsMeasure && measuredKeys.size > 0) {
      setRemeasure({
        entries: data.map((item, i) => ({ item, index: i, key: rowKeys[i] })),
        cursor: 0,
        widths: {},
      });
    } else {
      setMeasuredWidths({});
      setMeasuredKeys(new Set());
      setRemeasure(null);
    }
  }

  const { displayData, displayKeys, pending } = useMemo(() => {
    if (!needsMeasure) {
      return { displayData: data, displayKeys: rowKeys, pending: [] as GhostEntry<T>[] };
    }
    const display: T[] = [];
    const keys: string[] = [];
    const pend: GhostEntry<T>[] = [];
    data.forEach((item, i) => {
      const key = rowKeys[i];
      if (measuredKeys.has(key)) {
        display.push(item);
        keys.push(key);
      } else {
        pend.push({ item, index: i, key });
      }
    });
    return { displayData: display, displayKeys: keys, pending: pend };
  }, [data, rowKeys, needsMeasure, measuredKeys]);

  const pendingBatch = useMemo(() => pending.slice(0, MEASURE_BATCH_SIZE), [pending]);

  const handleMeasured = useCallback(
    (batchWidths: Record<string, number>) => {
      setMeasuredWidths((prev) => mergeMaxWidths(prev, batchWidths));
      setMeasuredKeys((prev) => {
        const next = new Set(prev);
        pendingBatch.forEach((entry) => next.add(entry.key));
        return next;
      });
      // 重测进行中：新上屏行的宽度并入重测累加器，最终整体替换时不丢失
      setRemeasure((prev) =>
        prev ? { ...prev, widths: mergeMaxWidths(prev.widths, batchWidths) } : prev,
      );
    },
    [pendingBatch],
  );

  const handleRemeasured = useCallback(
    (batchWidths: Record<string, number>) => {
      if (!remeasure) return;
      const widths = mergeMaxWidths(remeasure.widths, batchWidths);
      const nextCursor = remeasure.cursor + MEASURE_BATCH_SIZE;
      if (nextCursor >= remeasure.entries.length) {
        setMeasuredWidths(widths);
        setRemeasure(null);
      } else {
        setRemeasure({ entries: remeasure.entries, cursor: nextCursor, widths });
      }
    },
    [remeasure],
  );

  const handleSubMeasured = useCallback((key: string, widths: Record<string, number>) => {
    setMeasuredWidths((prev) => mergeMaxWidths(prev, widths));
    setSubMeasuredKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, []);

  const invalidateSubMeasured = useCallback((key: string) => {
    setSubMeasuredKeys((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }, []);

  const pendingGhost = useMemo<GhostBatch<T> | null>(
    () =>
      pendingBatch.length > 0
        ? {
            key: pendingBatch.map((entry) => entry.key).join('|'),
            entries: pendingBatch,
            onMeasured: handleMeasured,
          }
        : null,
    [pendingBatch, handleMeasured],
  );

  const remeasureGhost = useMemo<GhostBatch<T> | null>(
    () =>
      remeasure
        ? {
            key: `remeasure§${signature}§${remeasure.cursor}`,
            entries: remeasure.entries.slice(
              remeasure.cursor,
              remeasure.cursor + MEASURE_BATCH_SIZE,
            ),
            onMeasured: handleRemeasured,
          }
        : null,
    [remeasure, signature, handleRemeasured],
  );

  return {
    measuredWidths,
    /** 已测量放行、可进入列表的数据 */
    displayData,
    /** displayData 对应的行 key（同序） */
    displayKeys,
    hasPending: pending.length > 0,
    isRemeasuring: remeasure != null,
    pendingGhost,
    remeasureGhost,
    subMeasuredKeys,
    handleSubMeasured,
    invalidateSubMeasured,
  };
}
