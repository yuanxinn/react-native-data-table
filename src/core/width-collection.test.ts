import { collectCellWidth, createWidthCollector } from './width-collection';

describe('collectCellWidth', () => {
  it('宽度向上取整并加 1px 余量，同列取最大值', () => {
    const state = createWidthCollector();
    collectCellWidth(state, 'a', 'a:1', 100.2, 3);
    collectCellWidth(state, 'a', 'a:2', 88, 3);
    expect(state.widths.a).toBe(102);
  });

  it('重复 cellId 去重，重复上报的更大宽度也不生效', () => {
    const state = createWidthCollector();
    expect(collectCellWidth(state, 'a', 'a:1', 100, 2)).toBe(false);
    expect(collectCellWidth(state, 'a', 'a:1', 200, 2)).toBe(false);
    expect(state.measured.size).toBe(1);
    expect(state.widths.a).toBe(101);
  });

  it('测满 expected 格时返回 true 并置 done，之后继续收集被忽略', () => {
    const state = createWidthCollector();
    expect(collectCellWidth(state, 'a', 'a:1', 100, 2)).toBe(false);
    expect(collectCellWidth(state, 'b', 'b:1', 50, 2)).toBe(true);
    expect(state.done).toBe(true);
    expect(collectCellWidth(state, 'a', 'a:2', 500, 2)).toBe(false);
    expect(state.widths).toEqual({ a: 101, b: 51 });
  });
});
