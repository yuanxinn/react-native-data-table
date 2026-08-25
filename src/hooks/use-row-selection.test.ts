import { act, renderHook } from '@testing-library/react-native';

import type { RowSelectionConfig } from '../types';
import { useRowSelection } from './use-row-selection';

interface Row {
  id: string;
  locked?: boolean;
}

const keyExtractor = (item: Row) => item.id;
const DATA: Row[] = [{ id: 'a' }, { id: 'b', locked: true }, { id: 'c' }, { id: 'd' }];
/** 当前页只有前三行，d 在其它页 */
const PAGE = DATA.slice(0, 3);

type HookProps = Parameters<typeof useRowSelection<Row>>[0];

async function setup(selectedRowKeys: string[], onChange = jest.fn()) {
  const makeProps = (keys: string[]): HookProps => ({
    data: DATA,
    pageRows: PAGE,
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
  it('单行切换：onChange 按 data 顺序回吐 keys 与 rows', async () => {
    const { result, onChange } = await setup(['c']);
    await act(() => result.current.handleToggleSelect('a'));
    expect(onChange).toHaveBeenLastCalledWith(['a', 'c'], [DATA[0], DATA[2]]);

    await act(() => result.current.handleToggleSelect('c'));
    expect(onChange).toHaveBeenLastCalledWith([], []);
  });

  it('不在 data 中的已选 key 追加在末尾原样保留（跨页选择）', async () => {
    const { result, onChange } = await setup(['zz', 'c']);
    await act(() => result.current.handleToggleSelect('a'));
    expect(onChange).toHaveBeenLastCalledWith(['a', 'c', 'zz'], [DATA[0], DATA[2]]);
  });

  it('全选 / 半选态只看当前页的可选行', async () => {
    const { result, rerender, makeProps } = await setup([]);
    expect(result.current.selectableCount).toBe(2);
    expect(result.current.allChecked).toBe(false);
    expect(result.current.someChecked).toBe(false);

    await rerender(makeProps(['a']));
    expect(result.current.someChecked).toBe(true);

    await rerender(makeProps(['a', 'c']));
    expect(result.current.allChecked).toBe(true);
    expect(result.current.someChecked).toBe(false);
  });

  it('表头全选只翻转当前页可选行，禁用行与其它页保持原状', async () => {
    const { result, rerender, onChange, makeProps } = await setup(['b', 'd']);
    await act(() => result.current.handleToggleAll());
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b', 'c', 'd'], DATA);

    await rerender(makeProps(['a', 'b', 'c', 'd']));
    await act(() => result.current.handleToggleAll());
    expect(onChange).toHaveBeenLastCalledWith(['b', 'd'], [DATA[1], DATA[3]]);
  });

  it('selectAll / clearSelection 作用于全部 data', async () => {
    const { result, onChange } = await setup(['b']);
    await act(() => result.current.selectAll());
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b', 'c', 'd'], DATA);

    await act(() => result.current.clearSelection());
    expect(onChange).toHaveBeenLastCalledWith(['b'], [DATA[1]]);
  });

  it('不传 rowSelection 时回调全部为安全空操作', async () => {
    const view = await renderHook((props: HookProps) => useRowSelection<Row>(props), {
      initialProps: { data: DATA, pageRows: PAGE, keyExtractor },
    });
    await act(() => view.result.current.handleToggleSelect('a'));
    await act(() => view.result.current.selectAll());
    await act(() => view.result.current.clearSelection());
    expect(view.result.current.selectableCount).toBe(0);
  });
});
