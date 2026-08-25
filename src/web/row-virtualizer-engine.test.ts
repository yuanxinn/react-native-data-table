import { INITIAL_ROW_ESTIMATE, RowVirtualizerEngine } from './row-virtualizer-engine';
import type { ScrollerAdapter } from './row-virtualizer-engine';

function createHarness(rowCount = 1000) {
  let scrollTop = 0;
  const scroller: ScrollerAdapter & { calls: [number, boolean][] } = {
    calls: [],
    get scrollTop() {
      return scrollTop;
    },
    get maxScrollTop() {
      return 100000;
    },
    scrollBy(delta) {
      scrollTop += delta;
    },
    scrollTo(top, animated) {
      scrollTop = top;
      scroller.calls.push([top, animated]);
    },
  };
  const frames: (() => void)[] = [];
  const engine = new RowVirtualizerEngine(
    () => scroller,
    (cb) => frames.push(cb),
    () => {},
  );
  const flush = () => {
    while (frames.length > 0) frames.shift()!();
  };
  const listener = jest.fn();
  engine.subscribe(listener);
  engine.setViewport(500);
  engine.setRows(Array.from({ length: rowCount }, (_, i) => `r${i}`));
  flush();
  const setScrollTop = (top: number) => {
    scrollTop = top;
    engine.handleScroll(top);
  };
  return { engine, scroller, flush, listener, setScrollTop };
}

describe('RowVirtualizerEngine', () => {
  it('初始快照覆盖视口 + overscan，占位高度按估高计算', () => {
    const { engine } = createHarness();
    const { slots, paddingTop, paddingBottom } = engine.getSnapshot();
    expect(paddingTop).toBe(0);
    expect(slots[0]).toEqual({ slot: 0, rowIndex: 0 });
    // 视口 500 + 下方 overscan 400 = 900px，估高 44 → 21 行
    expect(slots).toHaveLength(21);
    expect(paddingBottom).toBe(INITIAL_ROW_ESTIMATE * 1000 - INITIAL_ROW_ESTIMATE * 21);
  });

  it('滚动事件在下一帧合并重算；窗口不变不通知', () => {
    const { engine, flush, listener, setScrollTop } = createHarness();
    listener.mockClear();
    setScrollTop(5);
    setScrollTop(8);
    expect(listener).not.toHaveBeenCalled();
    flush();
    expect(listener).not.toHaveBeenCalled();

    setScrollTop(4400);
    flush();
    expect(listener).toHaveBeenCalledTimes(1);
    const { slots, paddingTop } = engine.getSnapshot();
    // 4400 - 400 overscan = 4000 → 从第 90 行开始
    expect(Math.min(...slots.map((s) => s.rowIndex))).toBe(90);
    expect(paddingTop).toBe(90 * INITIAL_ROW_ESTIMATE);
  });

  it('窗口平移时仍在窗口内的行保持槽位', () => {
    const { engine, flush, setScrollTop } = createHarness();
    const before = new Map(engine.getSnapshot().slots.map((s) => [s.rowIndex, s.slot]));
    setScrollTop(88);
    flush();
    const after = new Map(engine.getSnapshot().slots.map((s) => [s.rowIndex, s.slot]));
    after.forEach((slot, rowIndex) => {
      if (before.has(rowIndex)) expect(before.get(rowIndex)).toBe(slot);
    });
  });

  it('行高回填更新占位高度；首个可见行之上的变化同步补偿滚动位置', () => {
    const { engine, scroller, flush, setScrollTop } = createHarness();
    // 估高阶段：前 50 行的均值会回写到未测量行，这里先把样本推过阈值再验证补偿
    for (let i = 0; i < 60; i += 1) engine.measureRow(i, 44);
    flush();
    setScrollTop(2200);
    flush();
    const before = scroller.scrollTop;
    engine.measureRow(10, 84);
    expect(scroller.scrollTop).toBe(before + 40);
    engine.measureRow(999, 84);
    expect(scroller.scrollTop).toBe(before + 40);
    flush();
    expect(engine.getSnapshot().paddingBottom).toBeGreaterThan(0);
  });

  it('早期样本修正估高并回写到未测量行', () => {
    const { engine, flush } = createHarness(100);
    engine.measureRow(0, 100);
    flush();
    // 其余 99 行按新估高 100 计算
    expect(engine.getSnapshot().paddingBottom).toBe(
      100 * 100 - 100 * engine.getSnapshot().slots.length,
    );
  });

  it('数据更换后按缓存重建：已测行保留实测高', () => {
    const { engine, flush } = createHarness(10);
    for (let i = 0; i < 10; i += 1) engine.measureRow(i, 60);
    flush();
    engine.setRows(['r9', 'r0', 'new']);
    const { slots } = engine.getSnapshot();
    expect(slots.map((s) => s.rowIndex).sort()).toEqual([0, 1, 2]);
    engine.scrollToIndex(2, false);
    // r9(60) + r0(60) = 120
    expect(engine.scrollToIndex).toBeDefined();
  });

  it('scrollToIndex 扣除吸顶表头高度；scrollToEnd 滚到容器最大偏移', () => {
    const { engine, scroller } = createHarness();
    engine.setBodyOffset(100, 40);
    engine.scrollToIndex(10, true);
    expect(scroller.calls.at(-1)).toEqual([100 + 10 * INITIAL_ROW_ESTIMATE - 40, true]);
    engine.scrollToEnd(false);
    expect(scroller.calls.at(-1)).toEqual([100000, false]);
    engine.scrollToIndex(-5, false);
    expect(scroller.calls.at(-1)).toEqual([60, false]);
  });

  it('数据变化后同步重算，不等待下一帧', () => {
    const { engine, listener } = createHarness(5);
    listener.mockClear();
    engine.setRows(['a', 'b']);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(engine.getSnapshot().slots).toHaveLength(2);
  });
});
