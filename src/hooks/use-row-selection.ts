import { useCallback, useMemo } from 'react';

import type { RowSelectionConfig } from '../types';
import { useLatest } from './use-latest';

type KeyOf<T> = (item: T, index: number) => string;

/** 未被 getCheckboxProps 禁用的行 key，按 rows 顺序 */
function selectableKeysOf<T>(
  rows: T[],
  keyExtractor: KeyOf<T>,
  rowSelection: RowSelectionConfig<T> | undefined,
): string[] {
  if (!rowSelection) return [];
  const keys: string[] = [];
  rows.forEach((item, i) => {
    if (!rowSelection.getCheckboxProps?.(item)?.disabled) keys.push(keyExtractor(item, i));
  });
  return keys;
}

/**
 * 派发选中结果：keys / rows 按 data 顺序；不在 data 中的已选 key 追加在末尾原样保留
 * （服务端分页时其它页的选中不会因为本页操作而丢失）。
 */
function emitSelection<T>(
  data: T[],
  keyExtractor: KeyOf<T>,
  rowSelection: RowSelectionConfig<T>,
  selected: Set<string>,
): void {
  const keys: string[] = [];
  const rows: T[] = [];
  const seen = new Set<string>();
  data.forEach((item, i) => {
    const key = keyExtractor(item, i);
    seen.add(key);
    if (selected.has(key)) {
      keys.push(key);
      rows.push(item);
    }
  });
  selected.forEach((key) => {
    if (!seen.has(key)) keys.push(key);
  });
  rowSelection.onChange(keys, rows);
}

/**
 * 行选择：单行切换、表头全选 / 反选（作用域为当前页）、selectAll / clearSelection（作用域为全部 data）。
 * 切换回调恒稳定，最新数据经 ref 读取。
 */
export function useRowSelection<T>({
  data,
  pageRows,
  keyExtractor,
  rowSelection,
}: {
  data: T[];
  pageRows: T[];
  keyExtractor: KeyOf<T>;
  rowSelection?: RowSelectionConfig<T>;
}) {
  const selectedRowKeys = rowSelection?.selectedRowKeys;
  const selectedSet = useMemo(() => new Set(selectedRowKeys ?? []), [selectedRowKeys]);

  const latest = useLatest({ data, keyExtractor, rowSelection });

  const handleToggleSelect = useCallback(
    (key: string) => {
      const { data: rows, keyExtractor: getKey, rowSelection: config } = latest.current;
      if (!config) return;
      const next = new Set(config.selectedRowKeys);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      emitSelection(rows, getKey, config, next);
    },
    [latest],
  );

  const pageSelectableKeys = useMemo(
    () => selectableKeysOf(pageRows, keyExtractor, rowSelection),
    [pageRows, keyExtractor, rowSelection],
  );
  const allChecked =
    pageSelectableKeys.length > 0 && pageSelectableKeys.every((k) => selectedSet.has(k));
  const someChecked = !allChecked && pageSelectableKeys.some((k) => selectedSet.has(k));

  const handleToggleAll = useCallback(() => {
    if (!rowSelection) return;
    const next = new Set(rowSelection.selectedRowKeys);
    pageSelectableKeys.forEach((k) => (allChecked ? next.delete(k) : next.add(k)));
    emitSelection(data, keyExtractor, rowSelection, next);
  }, [rowSelection, allChecked, pageSelectableKeys, data, keyExtractor]);

  const selectAll = useCallback(() => {
    const { data: rows, keyExtractor: getKey, rowSelection: config } = latest.current;
    if (!config) return;
    const next = new Set(config.selectedRowKeys);
    selectableKeysOf(rows, getKey, config).forEach((k) => next.add(k));
    emitSelection(rows, getKey, config, next);
  }, [latest]);

  const clearSelection = useCallback(() => {
    const { data: rows, keyExtractor: getKey, rowSelection: config } = latest.current;
    if (!config) return;
    const next = new Set(config.selectedRowKeys);
    selectableKeysOf(rows, getKey, config).forEach((k) => next.delete(k));
    emitSelection(rows, getKey, config, next);
  }, [latest]);

  return {
    selectAll,
    clearSelection,
    selectedSet,
    allChecked,
    someChecked,
    /** 当前页可选行数量；0 时表头全选框禁用 */
    selectableCount: pageSelectableKeys.length,
    handleToggleSelect,
    handleToggleAll,
  };
}
