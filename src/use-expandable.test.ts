import { act, renderHook } from '@testing-library/react-native';

import { useExpandable } from './use-expandable';

interface Row {
  id: string;
}

const keyExtractor = (item: Row) => item.id;
const DATA: Row[] = [{ id: 'a' }, { id: 'b' }];

type HookProps = Parameters<typeof useExpandable<Row, string>>[0];

async function setup(overrides: Partial<HookProps> = {}) {
  const initialProps: HookProps = {
    expandedRowType: 'sub-table',
    data: DATA,
    keyExtractor,
    ...overrides,
  };
  return await renderHook((props: HookProps) => useExpandable<Row, string>(props), { initialProps });
}

describe('useExpandable', () => {
  it('展开/收起切换 expandedKeys', async () => {
    const { result } = await setup();
    await act(() => result.current.handleToggleExpand('a'));
    expect(result.current.expandedKeys.has('a')).toBe(true);

    await act(() => result.current.handleToggleExpand('a'));
    expect(result.current.expandedKeys.has('a')).toBe(false);
  });

  it('custom 模式不触发异步取数', async () => {
    const onExpandFetch = jest.fn();
    const { result } = await setup({ expandedRowType: 'custom', onExpandFetch });
    await act(() => result.current.handleToggleExpand('a'));
    expect(onExpandFetch).not.toHaveBeenCalled();
  });

  it('sub-table 首次展开触发取数：loading → done，onFetchStart 同步回调', async () => {
    const onFetchStart = jest.fn();
    // 受控 Promise：解决前可观察 loading 中间态
    let resolveFetch!: (value: string) => void;
    const onExpandFetch = jest.fn(
      () => new Promise<string>((resolve) => (resolveFetch = resolve)),
    );
    const { result } = await setup({ onExpandFetch, onFetchStart });

    await act(() => result.current.handleToggleExpand('b'));
    expect(onExpandFetch).toHaveBeenCalledWith(DATA[1], 1);
    expect(onFetchStart).toHaveBeenCalledWith('b');
    expect(result.current.asyncState.b.status).toBe('loading');

    await act(async () => resolveFetch('sub-data'));
    expect(result.current.asyncState.b).toEqual({ status: 'done', data: 'sub-data' });
  });

  it('取数结果按行 key 缓存：收起再展开不重复取数', async () => {
    const onExpandFetch = jest.fn().mockResolvedValue('sub-data');
    const { result } = await setup({ onExpandFetch });

    await act(() => result.current.handleToggleExpand('a'));
    await act(async () => {});
    await act(() => result.current.handleToggleExpand('a'));
    await act(() => result.current.handleToggleExpand('a'));

    expect(onExpandFetch).toHaveBeenCalledTimes(1);
    expect(result.current.expandedKeys.has('a')).toBe(true);
  });

  it('取数失败进入 error 态，handleRetryFetch 重试后恢复 done', async () => {
    const error = new Error('network');
    const onExpandFetch = jest
      .fn()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce('recovered');
    const { result } = await setup({ onExpandFetch });

    await act(() => result.current.handleToggleExpand('a'));
    await act(async () => {});
    expect(result.current.asyncState.a).toEqual({ status: 'error', error });

    await act(() => result.current.handleRetryFetch('a'));
    await act(async () => {});
    expect(result.current.asyncState.a).toEqual({ status: 'done', data: 'recovered' });
  });
});
