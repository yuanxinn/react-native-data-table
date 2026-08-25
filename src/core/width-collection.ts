export interface WidthCollector {
  widths: Record<string, number>;
  measured: Set<string>;
  done: boolean;
}

export function createWidthCollector(): WidthCollector {
  return { widths: {}, measured: new Set(), done: false };
}

/**
 * 收集一格的测量宽度：按 cellId 去重，向上取整并留 1px 余量（小数宽度会在真实渲染时换行），
 * 同列取最大值。测满 expected 格时置 done 并返回 true。
 */
export function collectCellWidth(
  state: WidthCollector,
  colKey: string,
  cellId: string,
  rawWidth: number,
  expected: number,
): boolean {
  if (state.done || state.measured.has(cellId)) return false;
  state.measured.add(cellId);
  const width = Math.ceil(rawWidth) + 1;
  if (width > (state.widths[colKey] ?? 0)) state.widths[colKey] = width;
  if (state.measured.size >= expected) {
    state.done = true;
    return true;
  }
  return false;
}
