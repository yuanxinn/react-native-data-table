import { act, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { Text } from 'react-native';

import { DataTable } from './data-table';
import type { DataTableHandle, TableColumn } from './types';

interface Row {
  id: string;
  name: string;
}

const ROWS: Row[] = Array.from({ length: 500 }, (_, i) => ({ id: `r${i}`, name: `Row ${i}` }));

const COLUMNS: TableColumn<Row>[] = [
  { title: '名称', dataIndex: 'name', width: 120, fixed: 'left' },
  { title: '编号', dataIndex: 'id', width: 200 },
  { title: '操作', dataIndex: 'op', width: 80, fixed: 'right', render: () => <Text>操作</Text> },
];

const keyExtractor = (row: Row) => row.id;

describe('DataTable (web)', () => {
  it('单滚动容器：表头 sticky 吸顶，固定列组 sticky 钉边', () => {
    render(<DataTable data={ROWS} columns={COLUMNS} keyExtractor={keyExtractor} />);
    const table = screen.getByRole('table');
    expect(table.style.overflowX).toBe('auto');
    expect(table.style.overflowY).toBe('auto');

    const [headerGroup] = screen.getAllByRole('rowgroup');
    expect(headerGroup.style.position).toBe('sticky');
    expect(headerGroup.style.top).toBe('0px');

    const firstRow = screen.getAllByRole('row')[1];
    const groups = [...firstRow.children].filter(
      (el) => (el as HTMLElement).style.position === 'sticky',
    );
    expect(groups).toHaveLength(2);
    expect((groups[0] as HTMLElement).style.left).toBe('0px');
    expect((groups[1] as HTMLElement).style.right).toBe('0px');
  });

  it('只渲染窗口内的行，槽位用 order 排序，其余高度用占位撑起', () => {
    render(<DataTable data={ROWS} columns={COLUMNS} keyExtractor={keyExtractor} />);
    const rows = screen.getAllByRole('row');
    expect(rows.length).toBeGreaterThan(5);
    expect(rows.length).toBeLessThan(100);
    expect(screen.getByText('Row 0')).toBeTruthy();
    expect(screen.queryByText('Row 499')).toBeNull();

    const body = screen.getAllByRole('rowgroup')[1];
    expect(Number.parseFloat(body.style.paddingBottom)).toBeGreaterThan(0);
    const slotOrders = [...body.children].map((el) => Number((el as HTMLElement).style.order));
    expect(slotOrders).toEqual(slotOrders.map((_, i) => i));
  });

  it('滚动后窗口平移：已渲染行复用槽位，新行进入', async () => {
    render(<DataTable data={ROWS} columns={COLUMNS} keyExtractor={keyExtractor} />);
    const table = screen.getByRole('table');
    await act(async () => {
      table.scrollTop = 4400;
      table.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    });
    expect(screen.queryByText('Row 0')).toBeNull();
    expect(screen.getByText('Row 100')).toBeTruthy();
    const body = screen.getAllByRole('rowgroup')[1];
    expect(Number.parseFloat(body.style.paddingTop)).toBeGreaterThan(0);
  });

  it('命令式句柄：scrollToLeft 归零横向偏移，scrollToIndex 写入纵向偏移', () => {
    const ref = createRef<DataTableHandle>();
    render(<DataTable ref={ref} data={ROWS} columns={COLUMNS} keyExtractor={keyExtractor} />);
    const table = screen.getByRole('table');
    table.scrollLeft = 120;
    ref.current!.scrollToLeft();
    expect(table.scrollLeft).toBe(0);
    ref.current!.scrollToIndex(10);
    expect(table.scrollTop).toBe(10 * 44);
  });

  it('分页器渲染在滚动容器之外', () => {
    render(
      <DataTable
        data={ROWS}
        columns={COLUMNS}
        keyExtractor={keyExtractor}
        pagination={{ pageSize: 20, showTotal: (total) => `共 ${total} 条` }}
      />,
    );
    const nav = screen.getByRole('navigation');
    expect(screen.getByRole('table').contains(nav)).toBe(false);
    expect(screen.getByText('共 500 条')).toBeTruthy();
    expect(screen.getAllByRole('row')).toHaveLength(21);
  });
});

/** 用带 changedTouches 的普通事件模拟触摸，避免依赖 jsdom 的 TouchEvent 构造规则 */
function dispatchTouch(
  el: HTMLElement,
  type: 'touchstart' | 'touchmove' | 'touchend',
  x: number,
  y: number,
  identifier = 1,
): boolean {
  const event = new Event(type, { bubbles: true, cancelable: true });
  const touch = { identifier, clientX: x, clientY: y, pageX: x, pageY: y, target: el };
  // react-native-web 的响应者系统会读 touches / changedTouches，形状要和真实 TouchEvent 一致
  Object.defineProperty(event, 'changedTouches', { value: [touch] });
  Object.defineProperty(event, 'touches', { value: type === 'touchend' ? [] : [touch] });
  Object.defineProperty(event, 'targetTouches', { value: type === 'touchend' ? [] : [touch] });
  return el.dispatchEvent(event);
}

function mockScrollSize(el: HTMLElement, scrollWidth: number, clientWidth: number) {
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scrollWidth });
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth });
}

describe('DataTable (web) 横向边缘守卫', () => {
  it('滚动容器关闭回弹与滚动链', () => {
    render(<DataTable data={ROWS} columns={COLUMNS} keyExtractor={keyExtractor} />);
    const table = screen.getByRole('table');
    expect(table.style.overscrollBehaviorX).toBe('none');
    expect(table.style.overscrollBehaviorY).toBe('none');
  });

  it('左缘往外拖被拦下，往内拖与纵向拖交给浏览器', () => {
    render(<DataTable data={ROWS} columns={COLUMNS} keyExtractor={keyExtractor} />);
    const table = screen.getByRole('table');
    mockScrollSize(table, 1000, 400);
    table.scrollLeft = 0;

    dispatchTouch(table, 'touchstart', 100, 100);
    expect(dispatchTouch(table, 'touchmove', 130, 102)).toBe(false);
    expect(dispatchTouch(table, 'touchmove', 90, 102)).toBe(false);
    dispatchTouch(table, 'touchend', 90, 102);

    dispatchTouch(table, 'touchstart', 100, 100);
    expect(dispatchTouch(table, 'touchmove', 70, 102)).toBe(true);
    dispatchTouch(table, 'touchend', 70, 102);

    dispatchTouch(table, 'touchstart', 100, 100);
    expect(dispatchTouch(table, 'touchmove', 105, 140)).toBe(true);
    dispatchTouch(table, 'touchend', 105, 140);
  });

  it('右缘往外拖被拦下；内容不足一屏时横拖一律拦下', () => {
    render(<DataTable data={ROWS} columns={COLUMNS} keyExtractor={keyExtractor} />);
    const table = screen.getByRole('table');
    mockScrollSize(table, 1000, 400);
    table.scrollLeft = 600;
    dispatchTouch(table, 'touchstart', 100, 100);
    expect(dispatchTouch(table, 'touchmove', 60, 100)).toBe(false);
    dispatchTouch(table, 'touchend', 60, 100);

    mockScrollSize(table, 400, 400);
    table.scrollLeft = 0;
    dispatchTouch(table, 'touchstart', 100, 100);
    expect(dispatchTouch(table, 'touchmove', 60, 100)).toBe(false);
    dispatchTouch(table, 'touchend', 60, 100);
  });
});
