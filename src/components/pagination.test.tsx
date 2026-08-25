import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { resolvePagination } from '../core/pagination';
import type { PaginationConfig } from '../types';
import { Pagination } from './pagination';

async function setup(config: PaginationConfig, current = 1, pageSize = 10, total = 95) {
  const onChange = jest.fn();
  const state = resolvePagination({ current, pageSize, total });
  const view = await render(<Pagination state={state} config={config} onChange={onChange} />);
  return { ...view, onChange };
}

describe('Pagination', () => {
  it('首页时上一页禁用，点击页码回调 onChange', async () => {
    const { onChange } = await setup({});
    expect(screen.getByText('‹').parent?.props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(screen.getByText('3'));
    expect(onChange).toHaveBeenCalledWith(3, 10);
    await fireEvent.press(screen.getByText('›'));
    expect(onChange).toHaveBeenCalledWith(2, 10);
  });

  it('页码折叠成首尾 + 当前页附近，当前页标记 selected', async () => {
    await setup({}, 5);
    expect(screen.getAllByText('…')).toHaveLength(2);
    expect(screen.getByText('5').parent?.props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(screen.queryByText('2')).toBeNull();
  });

  it('每页条数选项与总数文案', async () => {
    const { onChange } = await setup({
      pageSizeOptions: [10, 20],
      showTotal: (total, [from, to]) => `${from}-${to} / ${total}`,
    });
    expect(screen.getByText('1-10 / 95')).toBeTruthy();
    await fireEvent.press(screen.getByText('20 条/页'));
    expect(onChange).toHaveBeenCalledWith(1, 20);
  });

  it('render 完全接管 UI', async () => {
    await setup(
      { render: ({ current, pageCount }) => <Text>{`${current}/${pageCount}`}</Text> },
      2,
    );
    expect(screen.getByText('2/10')).toBeTruthy();
    expect(screen.queryByText('‹')).toBeNull();
  });
});
