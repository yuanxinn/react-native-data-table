import {
  mergeColumns,
  mergeMaxWidths,
  resolveColumnLayout,
  SELECTION_COLUMN_WIDTH,
  SELECTION_KEY,
  spanWidth,
} from './column-layout';
import type { TableColumn } from '../types';

interface Row {
  a: string;
  b: string;
  c: string;
}

const col = (partial: Partial<TableColumn<Row>> & { dataIndex: string }): TableColumn<Row> => ({
  title: partial.dataIndex,
  ...partial,
});

describe('mergeColumns', () => {
  it('无行选择时原样返回列数组，mergeIntoDataIndex 为 null', () => {
    const columns = [col({ dataIndex: 'a' }), col({ dataIndex: 'b' })];
    const res = mergeColumns(columns, null);
    expect(res.columns).toEqual(columns);
    expect(res.mergeIntoDataIndex).toBeNull();
  });

  it('默认注入为第一列：定宽 48、居中、自动打 fixed:left', () => {
    const { columns } = mergeColumns([col({ dataIndex: 'a' })], { position: 'first' });
    expect(columns[0]).toMatchObject({
      dataIndex: SELECTION_KEY,
      width: SELECTION_COLUMN_WIDTH,
      align: 'center',
      fixed: 'left',
    });
    expect(columns[1].dataIndex).toBe('a');
  });

  it('position 为 last 时注入为最后一列并自动打 fixed:right', () => {
    const { columns } = mergeColumns([col({ dataIndex: 'a' })], { position: 'last' });
    const last = columns[columns.length - 1];
    expect(last.dataIndex).toBe(SELECTION_KEY);
    expect(last.fixed).toBe('right');
  });

  it('选择列归入对应固定流：left 排在已有左固定之后，right 排在已有右固定之前', () => {
    const left = mergeColumns([col({ dataIndex: 'a', fixed: 'left' }), col({ dataIndex: 'b' })], {
      position: 'first',
    });
    expect(left.columns.map((c) => c.dataIndex)).toEqual(['a', SELECTION_KEY, 'b']);

    const right = mergeColumns([col({ dataIndex: 'a' }), col({ dataIndex: 'b', fixed: 'right' })], {
      position: 'last',
    });
    expect(right.columns.map((c) => c.dataIndex)).toEqual(['a', SELECTION_KEY, 'b']);
  });

  it('左固定归位最前、右固定归位最后，各组内保持声明顺序', () => {
    const { columns } = mergeColumns(
      [
        col({ dataIndex: 'a' }),
        col({ dataIndex: 'b', fixed: 'right' }),
        col({ dataIndex: 'c', fixed: 'left' }),
        col({ dataIndex: 'd', fixed: 'left' }),
        col({ dataIndex: 'e' }),
        col({ dataIndex: 'f', fixed: 'right' }),
      ],
      null,
    );
    expect(columns.map((c) => c.dataIndex)).toEqual(['c', 'd', 'a', 'e', 'b', 'f']);
  });

  it('合并模式不注入选择列，返回宿主 dataIndex', () => {
    const res = mergeColumns([col({ dataIndex: 'a' }), col({ dataIndex: 'b' })], {
      position: 'first',
      mergeIntoDataIndex: 'b',
    });
    expect(res.columns.map((c) => c.dataIndex)).toEqual(['a', 'b']);
    expect(res.mergeIntoDataIndex).toBe('b');
  });

  it('合并宿主不存在时告警并回退为独立选择列', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const res = mergeColumns([col({ dataIndex: 'a' })], {
      position: 'first',
      mergeIntoDataIndex: 'nope',
    });
    expect(res.columns[0].dataIndex).toBe(SELECTION_KEY);
    expect(res.mergeIntoDataIndex).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('mergeMaxWidths', () => {
  it('同列取最大值，新列直接并入，且不修改入参', () => {
    const base = { a: 100, b: 200 };
    const merged = mergeMaxWidths(base, { a: 150, b: 120, c: 80 });
    expect(merged).toEqual({ a: 150, b: 200, c: 80 });
    expect(base).toEqual({ a: 100, b: 200 });
  });
});

describe('resolveColumnLayout', () => {
  it('定宽列直接使用 width，不参与弹性分配', () => {
    const { widths, totalWidth } = resolveColumnLayout(
      [col({ dataIndex: 'a', width: 80 }), col({ dataIndex: 'b', width: 120 })],
      {},
      0,
    );
    expect(widths).toEqual([80, 120]);
    expect(totalWidth).toBe(200);
  });

  it('自适应列取测量宽与 minWidth 的最大值；未测量且无 minWidth 用兜底宽 100', () => {
    const { widths } = resolveColumnLayout(
      [
        col({ dataIndex: 'a', minWidth: 150 }),
        col({ dataIndex: 'b', minWidth: 60 }),
        col({ dataIndex: 'c' }),
      ],
      { 'a#0': 90, 'b#1': 200 },
      0,
    );
    expect(widths).toEqual([150, 200, 100]);
  });

  it('总宽小于容器宽时剩余空间均分给自适应列，余数补给最后一个', () => {
    const { widths, totalWidth } = resolveColumnLayout(
      [col({ dataIndex: 'a', width: 100 }), col({ dataIndex: 'b' }), col({ dataIndex: 'c' })],
      { 'b#1': 100, 'c#2': 100 },
      505,
    );
    expect(widths).toEqual([100, 202, 203]);
    expect(totalWidth).toBe(505);
  });

  it('总宽不小于容器宽、容器未测出、全部定宽三种情况都不拉伸', () => {
    expect(
      resolveColumnLayout(
        [col({ dataIndex: 'a' }), col({ dataIndex: 'b' })],
        { 'a#0': 300, 'b#1': 300 },
        400,
      ).widths,
    ).toEqual([300, 300]);
    expect(resolveColumnLayout([col({ dataIndex: 'a' })], { 'a#0': 100 }, 0).totalWidth).toBe(100);
    expect(
      resolveColumnLayout(
        [col({ dataIndex: 'a', width: 100 }), col({ dataIndex: 'b', width: 100 })],
        {},
        500,
      ).totalWidth,
    ).toBe(200);
  });

  it('按 fixed 拆成 left / center / right 三段，三段拼接即视觉列序', () => {
    const layout = resolveColumnLayout(
      [
        col({ dataIndex: 'a', width: 80, fixed: 'left' }),
        col({ dataIndex: 'b', width: 100, fixed: 'left' }),
        col({ dataIndex: 'c', width: 200 }),
        col({ dataIndex: 'd', width: 60, fixed: 'right' }),
      ],
      {},
      0,
    );
    expect(layout.left.map((c) => c.key)).toEqual(['a#0', 'b#1']);
    expect(layout.center.map((c) => c.key)).toEqual(['c#2']);
    expect(layout.right.map((c) => c.key)).toEqual(['d#3']);
    expect([...layout.left, ...layout.center, ...layout.right]).toEqual(layout.columns);
    expect(layout.columns.map((c) => c.index)).toEqual([0, 1, 2, 3]);
  });

  it('独立选择列标记 isSelection，合并宿主列标记 mergesSelection', () => {
    const injected = mergeColumns([col({ dataIndex: 'a' })], { position: 'first' });
    expect(resolveColumnLayout(injected.columns, {}, 0).columns.map((c) => c.isSelection)).toEqual([
      true,
      false,
    ]);

    const merged = mergeColumns([col({ dataIndex: 'a' }), col({ dataIndex: 'b' })], {
      position: 'first',
      mergeIntoDataIndex: 'b',
    });
    const layout = resolveColumnLayout(merged.columns, {}, 0, merged.mergeIntoDataIndex);
    expect(layout.columns.map((c) => c.mergesSelection)).toEqual([false, true]);
    expect(layout.columns.map((c) => c.isSelection)).toEqual([false, false]);
  });
});

describe('spanWidth', () => {
  it('累加从 start 起 span 列的宽度，越界部分忽略', () => {
    const { columns } = resolveColumnLayout(
      [
        col({ dataIndex: 'a', width: 10 }),
        col({ dataIndex: 'b', width: 20 }),
        col({ dataIndex: 'c', width: 30 }),
      ],
      {},
      0,
    );
    expect(spanWidth(columns, 1, 2)).toBe(50);
    expect(spanWidth(columns, 2, 5)).toBe(30);
  });
});
