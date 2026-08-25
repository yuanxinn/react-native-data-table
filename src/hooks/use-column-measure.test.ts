import { act, renderHook } from '@testing-library/react-native';

import type { TableColumn } from '../types';
import { useColumnMeasure } from './use-column-measure';

interface Row {
  id: string;
  name: string;
}

const keyExtractor = (item: Row) => item.id;
const makeRows = (n: number, prefix = 'r'): Row[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, name: `name-${i}` }));

const nameColumn: TableColumn<Row> = { title: 'Name', dataIndex: 'name' };
const autoColumns = [{ col: nameColumn, key: 'name#0' }];

type HookProps = Parameters<typeof useColumnMeasure<Row>>[0];

async function setup(overrides: Partial<HookProps> = {}) {
  const initialProps: HookProps = { data: makeRows(3), keyExtractor, autoColumns, ...overrides };
  const view = await renderHook((props: HookProps) => useColumnMeasure<Row>(props), {
    initialProps,
  });
  return { ...view, initialProps };
}

describe('useColumnMeasure 首测通道', () => {
  it('无自适应列时全量放行且不产生测量批次', async () => {
    const data = makeRows(3);
    const { result } = await setup({ data, autoColumns: [] });
    expect(result.current.displayData).toBe(data);
    expect(result.current.displayKeys).toEqual(['r0', 'r1', 'r2']);
    expect(result.current.hasPending).toBe(false);
    expect(result.current.pendingGhost).toBeNull();
  });

  it('新数据先扣留，测量完成后放行并合并列宽', async () => {
    const { result } = await setup();
    expect(result.current.displayData).toEqual([]);
    expect(result.current.hasPending).toBe(true);
    expect(result.current.pendingGhost?.entries.map((e) => e.key)).toEqual(['r0', 'r1', 'r2']);

    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 120 }));

    expect(result.current.displayKeys).toEqual(['r0', 'r1', 'r2']);
    expect(result.current.measuredWidths).toEqual({ 'name#0': 120 });
    expect(result.current.hasPending).toBe(false);
    expect(result.current.pendingGhost).toBeNull();
  });

  it('超过单批上限时分批测量、分波放行，列宽取各批最大值', async () => {
    const { result } = await setup({ data: makeRows(250) });
    expect(result.current.pendingGhost?.entries).toHaveLength(200);

    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 100 }));
    expect(result.current.displayData).toHaveLength(200);
    expect(result.current.pendingGhost?.entries).toHaveLength(50);

    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 110 }));
    expect(result.current.displayData).toHaveLength(250);
    expect(result.current.measuredWidths).toEqual({ 'name#0': 110 });
  });

  it('数据整体更换后旧 key 作废、新数据重新扣留，列宽缓存保留', async () => {
    const { result, rerender, initialProps } = await setup({ data: makeRows(2, 'a') });
    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 90 }));
    expect(result.current.displayData).toHaveLength(2);

    await rerender({ ...initialProps, data: makeRows(2, 'b') });
    expect(result.current.displayData).toEqual([]);
    expect(result.current.pendingGhost?.entries.map((e) => e.key)).toEqual(['b0', 'b1']);
    expect(result.current.measuredWidths).toEqual({ 'name#0': 90 });
  });

  it('重复 key 在开发期告警', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await setup({ data: [...makeRows(1), ...makeRows(1)] });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('重复 key'));
    warn.mockRestore();
  });
});

describe('useColumnMeasure 原地重测通道', () => {
  it('已有行上屏时签名变化走原地重测：行不下屏，完成后整体替换列宽（可缩窄）', async () => {
    const { result, rerender, initialProps } = await setup({ remeasureKey: 1 });
    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 150 }));

    await rerender({ ...initialProps, remeasureKey: 2 });
    expect(result.current.isRemeasuring).toBe(true);
    expect(result.current.displayData).toHaveLength(3);
    expect(result.current.remeasureGhost?.entries.map((e) => e.key)).toEqual(['r0', 'r1', 'r2']);

    await act(() => result.current.remeasureGhost!.onMeasured({ 'name#0': 80 }));
    expect(result.current.isRemeasuring).toBe(false);
    expect(result.current.measuredWidths).toEqual({ 'name#0': 80 });
    expect(result.current.displayData).toHaveLength(3);
  });

  it('无行上屏时签名变化直接作废缓存，走首测流程', async () => {
    const { result, rerender, initialProps } = await setup({ remeasureKey: 1 });
    await rerender({ ...initialProps, remeasureKey: 2 });
    expect(result.current.isRemeasuring).toBe(false);
    expect(result.current.pendingGhost).not.toBeNull();
  });

  it('重测期间新上屏批次的宽度并入重测累加器，最终替换不丢失', async () => {
    const { result, rerender, initialProps } = await setup({ data: makeRows(2), remeasureKey: 1 });
    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 150 }));

    const grown = [...initialProps.data, ...makeRows(1, 'x')];
    await rerender({ ...initialProps, data: grown, remeasureKey: 2 });
    expect(result.current.isRemeasuring).toBe(true);
    expect(result.current.pendingGhost?.entries.map((e) => e.key)).toEqual(['x0']);

    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 200 }));
    await act(() => result.current.remeasureGhost!.onMeasured({ 'name#0': 100 }));

    expect(result.current.isRemeasuring).toBe(false);
    expect(result.current.measuredWidths).toEqual({ 'name#0': 200 });
  });

  it('selectionSignature 变化同样触发重测并清空子表测量门控', async () => {
    const { result, rerender, initialProps } = await setup({ selectionSignature: 'none' });
    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 100 }));
    await act(() => result.current.handleSubMeasured('r0', { 'name#0': 130 }));
    expect(result.current.subMeasuredKeys.has('r0')).toBe(true);

    await rerender({ ...initialProps, selectionSignature: 'sel:__column__' });
    expect(result.current.isRemeasuring).toBe(true);
    expect(result.current.subMeasuredKeys.size).toBe(0);
  });
});

describe('useColumnMeasure 子表测量门控', () => {
  it('handleSubMeasured 并入列宽并放行该行；invalidateSubMeasured 作废', async () => {
    const { result } = await setup();
    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 100 }));

    await act(() => result.current.handleSubMeasured('r1', { 'name#0': 160 }));
    expect(result.current.subMeasuredKeys.has('r1')).toBe(true);
    expect(result.current.measuredWidths).toEqual({ 'name#0': 160 });

    await act(() => result.current.invalidateSubMeasured('r1'));
    expect(result.current.subMeasuredKeys.has('r1')).toBe(false);
  });
});
