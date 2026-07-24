import { useCallback, useEffect, useMemo, useState } from 'react';

import { mergeMaxWidths } from './column-layout';
import type { GhostEntry } from './ghost-measurer';
import type { TableColumn } from './types';

/** 幽灵测绘单批上限：超过则分批离屏挂载，避免大数据量一次性重帧 */
const MEASURE_BATCH_SIZE = 200;

/**
 * 原地重测通道（remeasureKey / 自适应列集合变化触发）：
 * 快照全量数据分批离屏重测，全部完成后一次性替换列宽——
 * 期间行保持旧列宽上屏，不下屏、纵向滚动不回顶。
 */
interface RemeasureState<T> {
  entries: GhostEntry<T>[];
  /** 已送测游标（entries 下标，按 MEASURE_BATCH_SIZE 推进） */
  cursor: number;
  /** 各批次累计的最大宽度；完成时整体替换 measuredWidths（合并取 max 无法让列缩窄） */
  widths: Record<string, number>;
}

/** 待送 GhostMeasurer 的一批离屏测绘任务；key 作 React key，换批次整体重挂载 */
export interface GhostBatch<T> {
  key: string;
  entries: GhostEntry<T>[];
  onMeasured: (widths: Record<string, number>) => void;
}

/**
 * 幽灵测绘全链路状态机：
 * - 首测通道（pendingGhost）：新数据先进幽灵区，测绘完成后按批放行进入 FlashList；
 * - 原地重测通道（remeasureGhost）：测绘签名（remeasureKey + 选择状态 + 自适应列集合）变化时
 *   快照全量数据分批重测，完成后一次性替换列宽，行不下屏；
 * - 子表宽度并入（handleSubMeasured）：展开行子表测宽后并入 measuredWidths 撑宽自适应列，
 *   subMeasuredKeys 门控子表测完再上屏，列宽体系重算时整体作废。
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
  /** 仅需自适应测绘的列（未配置 width 的列），附带列缓存 key */
  autoColumns: { col: TableColumn<T>; key: string }[];
  remeasureKey?: string | number;
  /**
   * 选择状态签名（开关 + 合并宿主列）。合并模式的选择框显隐不改变列 key，
   * 必须经此段并入测绘签名，批量开关切换才会触发原地重测（宿主列宽含/不含选择框）。
   */
  selectionSignature?: string;
}) {
  const needsMeasure = autoColumns.length > 0;

  // 行 key 全量只算一次：去重检查、key 清理、幽灵分拣、重测快照、FlashList keyExtractor 全部复用，
  // 避免每次数据变化把用户 keyExtractor 跑三四遍
  const rowKeys = useMemo(() => data.map((item, i) => keyExtractor(item, i)), [data, keyExtractor]);

  // __DEV__ 下检测重复行 key：重复 key 会让幽灵测绘门控永远测不满（onLayout 按 cellId 去重，
  // expected 凑不齐 → 行永远不上屏且无任何报错），FlashList 复用也会错乱。仅数据变化时检查一次。
  useEffect(() => {
    if (!__DEV__) return;
    const seen = new Set<string>();
    const dups = new Set<string>();
    rowKeys.forEach((k) => {
      if (seen.has(k)) dups.add(k);
      else seen.add(k);
    });
    if (dups.size > 0) {
      console.warn(
        `[DataTable] keyExtractor 返回重复 key：${[...dups].map((k) => `"${k}"`).join('、')}。` +
          '重复 key 会导致测绘门控卡住（对应行永远不上屏），请保证行 key 唯一。',
      );
    }
  }, [rowKeys]);

  // 各列历史最大测绘宽度缓存
  const [measuredWidths, setMeasuredWidths] = useState<Record<string, number>>({});
  // 已完成测绘、获准进入主列表的数据 key 集合
  const [measuredKeys, setMeasuredKeys] = useState<ReadonlySet<string>>(new Set());
  // 子表列宽已测的行 key（门控：测完再上屏 live 子表；列宽体系重算时作废）
  const [subMeasuredKeys, setSubMeasuredKeys] = useState<ReadonlySet<string>>(new Set());
  // 原地重测通道；null 表示未在重测
  const [remeasure, setRemeasure] = useState<RemeasureState<T> | null>(null);

  // 以下两段为 React 认可的「渲染期随 props 派生 state」模式，不会渲染中间态。
  // ① 数据整体更换（如下拉刷新换新 key）后清理已不在数据源中的测绘 key，避免集合无限增长
  const [prevData, setPrevData] = useState(data);
  if (prevData !== data) {
    setPrevData(data);
    if (needsMeasure && measuredKeys.size > 0) {
      const current = new Set<string>(rowKeys);
      let changed = false;
      const next = new Set<string>();
      measuredKeys.forEach((k) => {
        if (current.has(k)) {
          next.add(k);
        } else {
          changed = true;
        }
      });
      if (changed) setMeasuredKeys(next);
    }
  }

  // ② 测绘签名 = remeasureKey + 选择状态 + 自适应列集合。签名变化（字体档位调整、
  //    列增删/顺序变动、选择框显隐/合并宿主变更）时：
  //    已有行上屏则走原地重测通道——行保持旧列宽显示，快照全量数据分批离屏重测，
  //    完成后一次性替换列宽（不清 measuredKeys，行不下屏、纵向滚动不回顶）；
  //    尚无行上屏则直接作废缓存，走首次测绘流程。置于 ① 之后：同渲染同时触发时以本段为准。
  const autoKeysSignature = `${remeasureKey ?? ''}§${selectionSignature ?? ''}§${autoColumns.map((c) => c.key).join('|')}`;
  const [prevAutoKeysSignature, setPrevAutoKeysSignature] = useState(autoKeysSignature);
  if (prevAutoKeysSignature !== autoKeysSignature) {
    setPrevAutoKeysSignature(autoKeysSignature);
    // 列宽体系重算 → 子表列宽测量作废，展开的子表重新测量后再上屏
    setSubMeasuredKeys((prev) => (prev.size > 0 ? new Set<string>() : prev));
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

  // 增量拦截：新数据先进幽灵区，测绘完成后才放行进入 FlashList 数据源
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

  // 幽灵区单批切片：测完放行本批，pending 缩短后下一批自动进入，行分波上屏
  const pendingBatch = useMemo(() => pending.slice(0, MEASURE_BATCH_SIZE), [pending]);

  const handleMeasured = useCallback(
    (batchWidths: Record<string, number>) => {
      // 对比合并：本批最大宽 vs 历史缓存最大宽，取最大值
      setMeasuredWidths((prev) => mergeMaxWidths(prev, batchWidths));
      // 放行渲染：销毁幽灵区数据，正式追加进主列表
      setMeasuredKeys((prev) => {
        const next = new Set(prev);
        pendingBatch.forEach((entry) => next.add(entry.key));
        return next;
      });
      // 原地重测进行中：新上屏行的宽度同步并入重测累加器，最终整体替换时不丢失
      setRemeasure((prev) =>
        prev ? { ...prev, widths: mergeMaxWidths(prev.widths, batchWidths) } : prev,
      );
    },
    [pendingBatch],
  );

  // 重测批次完成：累入本批宽度并推进游标；全部完成则一次性替换列宽、关闭通道
  const handleRemeasured = useCallback(
    (batchWidths: Record<string, number>) => {
      if (!remeasure) return;
      const widths = mergeMaxWidths(remeasure.widths, batchWidths);
      const nextCursor = remeasure.cursor + MEASURE_BATCH_SIZE;
      if (nextCursor >= remeasure.entries.length) {
        // 整体替换而非合并：字体调小后列宽才缩得回去
        setMeasuredWidths(widths);
        setRemeasure(null);
      } else {
        setRemeasure({ entries: remeasure.entries, cursor: nextCursor, widths });
      }
    },
    [remeasure],
  );

  // 子表测宽并入父表缓存，并放行该行的 live 子表
  const handleSubMeasured = useCallback((key: string, widths: Record<string, number>) => {
    setMeasuredWidths((prev) => mergeMaxWidths(prev, widths));
    setSubMeasuredKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, []);

  // 重新取数前作废该行子表测量（新数据须重测后再上屏）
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
            key: `remeasure§${autoKeysSignature}§${remeasure.cursor}`,
            entries: remeasure.entries.slice(remeasure.cursor, remeasure.cursor + MEASURE_BATCH_SIZE),
            onMeasured: handleRemeasured,
          }
        : null,
    [remeasure, autoKeysSignature, handleRemeasured],
  );

  return {
    /** 各列历史最大测绘宽度，供 resolveColumnLayout 使用 */
    measuredWidths,
    /** 已测绘放行、可进入 FlashList 的数据 */
    displayData,
    /** displayData 对应的行 key（同序），供 FlashList keyExtractor 复用，免二次回调 */
    displayKeys,
    /** 幽灵区仍扣留数据（测绘中），期间应屏蔽 onEndReached 防重复取页 */
    hasPending: pending.length > 0,
    /** 原地重测进行中，期间同样屏蔽 onEndReached 防竞态 */
    isRemeasuring: remeasure != null,
    /** 首测通道当前批次；null 表示无待测数据 */
    pendingGhost,
    /** 重测通道当前批次；null 表示未在重测 */
    remeasureGhost,
    subMeasuredKeys,
    handleSubMeasured,
    invalidateSubMeasured,
  };
}
