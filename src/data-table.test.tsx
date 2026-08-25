import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { StyleSheet, Text } from 'react-native';

import { DataTable } from './data-table';
import type { TableColumn } from './types';

interface Row {
  id: string;
  name: string;
  age: number;
}

const ROWS: Row[] = [
  { id: 'a', name: 'Alice', age: 30 },
  { id: 'b', name: 'Bob', age: 41 },
  { id: 'c', name: 'Carol', age: 27 },
];

const FIXED_COLUMNS: TableColumn<Row>[] = [
  { title: '姓名', dataIndex: 'name', width: 120, fixed: 'left' },
  { title: '年龄', dataIndex: 'age', width: 80 },
  {
    title: '备注',
    dataIndex: 'remark',
    width: 100,
    fixed: 'right',
    render: (r) => <Text>备注-{r.id}</Text>,
  },
];

const keyExtractor = (row: Row) => row.id;

/** FlashList 在挂载后异步布局，渲染后先把它排队的更新冲掉 */
async function renderTable(element: ReactElement) {
  const view = await render(element);
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  return view;
}

/** 包含指定文本的 role=row 节点（普通 View 不是可访问元素，不能用 getByRole） */
function rowContaining(text: string) {
  const row = screen
    .root!.queryAll((node) => node.props.role === 'row')
    .find((node) => within(node).queryByText(text) != null);
  if (!row) throw new Error(`找不到包含「${text}」的行`);
  return row;
}

/** 离屏测量车道里的单元格（cellBase 内边距 + onLayout）逐个触发布局 */
async function fireGhostLayouts(width: number) {
  const cells = screen.root!.queryAll(
    (node) =>
      typeof node.props.onLayout === 'function' &&
      (StyleSheet.flatten(node.props.style) as { paddingHorizontal?: number } | undefined)
        ?.paddingHorizontal === 12,
  );
  for (const cell of cells) {
    await fireEvent(cell, 'layout', { nativeEvent: { layout: { width, height: 40 } } });
  }
  return cells.length;
}

describe('DataTable (native)', () => {
  it('定宽列直接上屏：吸顶表头、数据行与自定义单元格', async () => {
    await renderTable(
      <DataTable data={ROWS} columns={FIXED_COLUMNS} keyExtractor={keyExtractor} />,
    );
    // FlashList 的吸顶表头会把首项再渲染一份
    expect(screen.getAllByText('姓名').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('备注-c')).toBeTruthy();
    expect(rowContaining('Bob')).toBeTruthy();
  });

  it('自适应列先扣留在测量车道，测完放行', async () => {
    const columns: TableColumn<Row>[] = [
      { title: '姓名', dataIndex: 'name' },
      { title: '年龄', dataIndex: 'age', width: 80 },
    ];
    await renderTable(<DataTable data={ROWS} columns={columns} keyExtractor={keyExtractor} />);
    expect(screen.queryByText('Bob')).toBeNull();
    // 1 列 × (表头 + 3 行)
    expect(await fireGhostLayouts(90)).toBe(4);
    expect(await screen.findByText('Bob')).toBeTruthy();
  });

  it('行选择：勾选回调按 data 顺序返回，表头全选作用于当前页', async () => {
    const onChange = jest.fn();
    await renderTable(
      <DataTable
        data={ROWS}
        columns={FIXED_COLUMNS}
        keyExtractor={keyExtractor}
        rowSelection={{ selectedRowKeys: ['c'], onChange }}
      />,
    );
    await fireEvent.press(within(rowContaining('Alice')).getByRole('checkbox'));
    expect(onChange).toHaveBeenLastCalledWith(['a', 'c'], [ROWS[0], ROWS[2]]);

    const headerCheckbox = screen
      .getAllByRole('checkbox')
      .find((node) => node.props.accessibilityState?.checked === 'mixed');
    await fireEvent.press(headerCheckbox!);
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b', 'c'], ROWS);
  });

  it('分页：前端切片 + 内置分页器翻页', async () => {
    await renderTable(
      <DataTable
        data={ROWS}
        columns={FIXED_COLUMNS}
        keyExtractor={keyExtractor}
        pagination={{ defaultPageSize: 2 }}
      />,
    );
    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.queryByText('Carol')).toBeNull();
    await fireEvent.press(screen.getByText('2'));
    expect(await screen.findByText('Carol')).toBeTruthy();
    expect(screen.queryByText('Alice')).toBeNull();
  });

  it('点击行触发 onRowPress 并展开自定义面板', async () => {
    const onRowPress = jest.fn();
    await renderTable(
      <DataTable
        data={ROWS}
        columns={FIXED_COLUMNS}
        keyExtractor={keyExtractor}
        onRowPress={onRowPress}
        expandAnimationDuration={0}
        renderExpandedRow={(record) => <Text>详情-{record.id}</Text>}
      />,
    );
    expect(screen.queryByText('详情-b')).toBeNull();
    await fireEvent.press(rowContaining('Bob'));
    expect(onRowPress).toHaveBeenCalledWith(ROWS[1], 1);
    expect(await screen.findByText('详情-b')).toBeTruthy();
  });

  it('排序表头按 null → ascend → descend 轮转回调', async () => {
    const onSort = jest.fn();
    const columns: TableColumn<Row>[] = [
      { title: '年龄', dataIndex: 'age', width: 80, sorter: true },
    ];
    const { rerender } = await renderTable(
      <DataTable data={ROWS} columns={columns} keyExtractor={keyExtractor} onSort={onSort} />,
    );
    await fireEvent.press(screen.getAllByText('年龄')[0]);
    expect(onSort).toHaveBeenLastCalledWith({ dataIndex: 'age', order: 'ascend' });
    await rerender(
      <DataTable
        data={ROWS}
        columns={columns}
        keyExtractor={keyExtractor}
        onSort={onSort}
        currentSort={{ dataIndex: 'age', order: 'ascend' }}
      />,
    );
    await fireEvent.press(screen.getAllByText('年龄')[0]);
    expect(onSort).toHaveBeenLastCalledWith({ dataIndex: 'age', order: 'descend' });
  });

  it('空数据渲染 ListEmptyComponent', async () => {
    await renderTable(
      <DataTable
        data={[]}
        columns={FIXED_COLUMNS}
        keyExtractor={keyExtractor}
        ListEmptyComponent={<Text>没有数据</Text>}
      />,
    );
    expect(await screen.findByText('没有数据')).toBeTruthy();
  });
});
