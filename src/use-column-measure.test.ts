import { act, renderHook } from '@testing-library/react-native';

import type { TableColumn } from './types';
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
  const initialProps: HookProps = {
    data: makeRows(3),
    keyExtractor,
    autoColumns,
    ...overrides,
  };
  return { ...(await renderHook((props: HookProps) => useColumnMeasure<Row>(props), { initialProps })), initialProps };
}

describe('useColumnMeasure 首测通道', () => {
  it('无自适应列时全量放行且不产生幽灵批次', async () => {
    const data = makeRows(3);
    const { result } = await setup({ data, autoColumns: [] });
    expect(result.current.displayData).toBe(data);
    expect(result.current.displayKeys).toEqual(['r0', 'r1', 'r2']);
    expect(result.current.hasPending).toBe(false);
    expect(result.current.pendingGhost).toBeNull();
  });

  it('新数据先扣留在幽灵区，测绘完成后放行并合并列宽', async () => {
    const { result } = await setup();
    expect(result.current.displayData).toEqual([]);
    expect(result.current.hasPending).toBe(true);
    expect(result.current.pendingGhost?.entries.map((e) => e.key)).toEqual(['r0', 'r1', 'r2']);

    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 120 }));

    expect(result.current.displayData.map((r) => r.id)).toEqual(['r0', 'r1', 'r2']);
    expect(result.current.displayKeys).toEqual(['r0', 'r1', 'r2']);
    expect(result.current.measuredWidths).toEqual({ 'name#0': 120 });
    expect(result.current.hasPending).toBe(false);
    expect(result.current.pendingGhost).toBeNull();
  });

  it('超过单批上限时分批测绘、分波放行', async () => {
    const { result } = await setup({ data: makeRows(250) });
    expect(result.current.pendingGhost?.entries).toHaveLength(200);

    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 100 }));
    expect(result.current.displayData).toHaveLength(200);
    expect(result.current.hasPending).toBe(true);
    expect(result.current.pendingGhost?.entries).toHaveLength(50);

    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 110 }));
    expect(result.current.displayData).toHaveLength(250);
    expect(result.current.hasPending).toBe(false);
    // 分批取最大值合并
    expect(result.current.measuredWidths).toEqual({ 'name#0': 110 });
  });

  it('数据整体更换后旧 key 作废，新数据重新扣留', async () => {
    const { result, rerender, initialProps } = await setup({ data: makeRows(2, 'a') });
    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 90 }));
    expect(result.current.displayData).toHaveLength(2);

    await rerender({ ...initialProps, data: makeRows(2, 'b') });
    expect(result.current.displayData).toEqual([]);
    expect(result.current.pendingGhost?.entries.map((e) => e.key)).toEqual(['b0', 'b1']);
    // 历史最大列宽缓存保留（合并取 max），仅放行门控重置
    expect(result.current.measuredWidths).toEqual({ 'name#0': 90 });
  });
});

describe('useColumnMeasure 原地重测通道', () => {
  it('已有行上屏时签名变化走原地重测：行不下屏，完成后整体替换列宽（可缩窄）', async () => {
    const { result, rerender, initialProps } = await setup({ remeasureKey: 1 });
    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 150 }));
    expect(result.current.displayData).toHaveLength(3);

    await rerender({ ...initialProps, remeasureKey: 2 });
    expect(result.current.isRemeasuring).toBe(true);
    // 重测期间行保持上屏
    expect(result.current.displayData).toHaveLength(3);
    expect(result.current.remeasureGhost?.entries.map((e) => e.key)).toEqual(['r0', 'r1', 'r2']);

    await act(() => result.current.remeasureGhost!.onMeasured({ 'name#0': 80 }));
    expect(result.current.isRemeasuring).toBe(false);
    // 整体替换而非 max 合并：字体调小后列宽缩得回去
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

    // 触发重测，同时追加新数据（新行走首测通道）
    const grown = [...initialProps.data!, ...makeRows(1, 'x')];
    await rerender({ ...initialProps, data: grown, remeasureKey: 2 });
    expect(result.current.isRemeasuring).toBe(true);
    expect(result.current.pendingGhost?.entries.map((e) => e.key)).toEqual(['x0']);

    // 首测批次先完成，且测出比重测更宽的值
    await act(() => result.current.pendingGhost!.onMeasured({ 'name#0': 200 }));
    // 重测批次完成（快照只含旧 2 行）
    await act(() => result.current.remeasureGhost!.onMeasured({ 'name#0': 100 }));

    expect(result.current.isRemeasuring).toBe(false);
    // 首测并入的 200 在整体替换时保留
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
    // 子表宽度按 max 并入父表缓存
    expect(result.current.measuredWidths).toEqual({ 'name#0': 160 });

    await act(() => result.current.invalidateSubMeasured('r1'));
    expect(result.current.subMeasuredKeys.has('r1')).toBe(false);
  });
});
