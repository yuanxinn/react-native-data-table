import { act, renderHook } from '@testing-library/react-native';

import type { PaginationConfig } from '../types';
import { usePagination } from './use-pagination';

const DATA = Array.from({ length: 25 }, (_, i) => i + 1);

async function setup(pagination: PaginationConfig | false | undefined, data = DATA) {
  return await renderHook(
    (props: { pagination: PaginationConfig | false | undefined; data: number[] }) =>
      usePagination(props.data, props.pagination),
    { initialProps: { pagination, data } },
  );
}

describe('usePagination', () => {
  it('未启用时全量透出', async () => {
    const { result } = await setup(undefined);
    expect(result.current.enabled).toBe(false);
    expect(result.current.pageRows).toBe(DATA);
    expect(result.current.hidden).toBe(true);

    const off = await setup(false);
    expect(off.result.current.enabled).toBe(false);
  });

  it('前端切片：非受控页码内部维护，翻页与改每页条数都会回调 onChange', async () => {
    const onChange = jest.fn();
    const { result } = await setup({ defaultPageSize: 10, onChange });
    expect(result.current.state).toMatchObject({
      current: 1,
      pageSize: 10,
      total: 25,
      pageCount: 3,
    });
    expect(result.current.pageRows).toEqual(DATA.slice(0, 10));

    await act(() => result.current.setPage(3, 10));
    expect(result.current.pageRows).toEqual([21, 22, 23, 24, 25]);
    expect(onChange).toHaveBeenLastCalledWith(3, 10);

    await act(() => result.current.setPage(3, 20));
    expect(result.current.state).toMatchObject({ current: 2, pageSize: 20 });
    expect(onChange).toHaveBeenLastCalledWith(2, 20);
  });

  it('受控页码只回调不改内部状态', async () => {
    const onChange = jest.fn();
    const { result } = await setup({ current: 2, pageSize: 10, onChange });
    expect(result.current.pageRows).toEqual(DATA.slice(10, 20));
    await act(() => result.current.setPage(3, 10));
    expect(onChange).toHaveBeenCalledWith(3, 10);
    expect(result.current.state.current).toBe(2);
  });

  it('服务端分页：data 即当前页，页数按 total 计算', async () => {
    const page = [101, 102, 103];
    const { result } = await setup({ current: 4, pageSize: 3, total: 100 }, page);
    expect(result.current.pageRows).toBe(page);
    expect(result.current.state).toMatchObject({ current: 4, pageCount: 34, range: [10, 12] });
  });

  it('hideOnSinglePage 在只有一页时隐藏分页器', async () => {
    const single = await setup({ pageSize: 50, hideOnSinglePage: true });
    expect(single.result.current.hidden).toBe(true);
    const multi = await setup({ pageSize: 10, hideOnSinglePage: true });
    expect(multi.result.current.hidden).toBe(false);
  });

  it('数据变短后当前页夹紧到最后一页', async () => {
    const { result, rerender } = await setup({ current: 3, pageSize: 10 });
    expect(result.current.state.current).toBe(3);
    await rerender({ pagination: { current: 3, pageSize: 10 }, data: DATA.slice(0, 12) });
    expect(result.current.state.current).toBe(2);
    expect(result.current.pageRows).toEqual([11, 12]);
  });
});
