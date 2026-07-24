import { act, renderHook } from '@testing-library/react-native';

import type { RowSelectionConfig } from './types';
import { useRowSelection } from './use-row-selection';

interface Row {
  id: string;
  locked?: boolean;
}

const keyExtractor = (item: Row) => item.id;
const DATA: Row[] = [{ id: 'a' }, { id: 'b', locked: true }, { id: 'c' }];

type HookProps = Parameters<typeof useRowSelection<Row>>[0];

async function setup(selectedRowKeys: string[], onChange = jest.fn()) {
  const makeProps = (keys: string[]): HookProps => ({
    data: DATA,
    keyExtractor,
    rowSelection: {
      selectedRowKeys: keys,
      onChange,
      getCheckboxProps: (record) => ({ disabled: record.locked }),
    } satisfies RowSelectionConfig<Row>,
  });
  const view = await renderHook((props: HookProps) => useRowSelection<Row>(props), {
    initialProps: makeProps(selectedRowKeys),
  });
  return { ...view, onChange, makeProps };
}

describe('useRowSelection', () => {
  it('单行切换：选中/取消，onChange 按 data 顺序回吐 keys 与 rows', async () => {
    const { result, onChange } = await setup(['c']);
    await act(() => result.current.handleToggleSelect('a'));
    expect(onChange).toHaveBeenLastCalledWith(['a', 'c'], [DATA[0], DATA[2]]);

    await act(() => result.current.handleToggleSelect('c'));
    expect(onChange).toHaveBeenLastCalledWith([], []);
  });

  it('全选态判定排除禁用行；半选态在部分选中时成立', async () => {
    const { result, rerender, makeProps } = await setup([]);
    expect(result.current.allChecked).toBe(false);
    expect(result.current.someChecked).toBe(false);
    // 可选行 = a、c（b 被禁用）
    expect(result.current.selectableCount).toBe(2);

    await rerender(makeProps(['a']));
    expect(result.current.allChecked).toBe(false);
    expect(result.current.someChecked).toBe(true);

    await rerender(makeProps(['a', 'c']));
    expect(result.current.allChecked).toBe(true);
    expect(result.current.someChecked).toBe(false);
  });

  it('表头全选：只翻转可选行；反选时保留禁用行的已选状态', async () => {
    const { result, rerender, onChange, makeProps } = await setup(['b']);
    await act(() => result.current.handleToggleAll());
    // 全选补上 a、c，禁用行 b 原本选中保持
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b', 'c'], DATA);

    await rerender(makeProps(['a', 'b', 'c']));
    await act(() => result.current.handleToggleAll());
    // 反选只清可选行，b 保留
    expect(onChange).toHaveBeenLastCalledWith(['b'], [DATA[1]]);
  });

  it('selectAll / clearSelection 命令式方法与全选框语义一致', async () => {
    const { result, onChange } = await setup(['b']);
    await act(() => result.current.selectAll());
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b', 'c'], DATA);

    await act(() => result.current.clearSelection());
    expect(onChange).toHaveBeenLastCalledWith(['b'], [DATA[1]]);
  });

  it('不传 rowSelection 时回调全部为安全空操作', async () => {
    const view = await renderHook((props: HookProps) => useRowSelection<Row>(props), {
      initialProps: { data: DATA, keyExtractor },
    });
    // 全部为安全空操作，不抛错也不触发任何回调
    await act(() => view.result.current.handleToggleSelect('a'));
    await act(() => view.result.current.selectAll());
    await act(() => view.result.current.clearSelection());
    expect(view.result.current.selectableCount).toBe(0);
  });
});
