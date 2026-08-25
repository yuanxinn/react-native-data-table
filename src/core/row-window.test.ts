import { assignSlots, computeRowWindow, HeightIndex, sameWindow } from './row-window';

describe('HeightIndex', () => {
  it('前缀和与总高', () => {
    const index = new HeightIndex([10, 20, 30, 40]);
    expect(index.count).toBe(4);
    expect(index.prefix(0)).toBe(0);
    expect(index.prefix(2)).toBe(30);
    expect(index.prefix(4)).toBe(100);
    expect(index.prefix(99)).toBe(100);
    expect(index.total()).toBe(100);
  });

  it('set 返回变化量并更新前缀和；越界忽略', () => {
    const index = new HeightIndex([10, 20, 30]);
    expect(index.set(1, 50)).toBe(30);
    expect(index.get(1)).toBe(50);
    expect(index.prefix(3)).toBe(90);
    expect(index.set(1, 50)).toBe(0);
    expect(index.set(9, 50)).toBe(0);
  });

  it('lowerBound 返回包含该偏移的行；边界落到下一行，越界夹到末行', () => {
    const index = new HeightIndex([10, 20, 30]);
    expect(index.lowerBound(-5)).toBe(0);
    expect(index.lowerBound(0)).toBe(0);
    expect(index.lowerBound(9)).toBe(0);
    expect(index.lowerBound(10)).toBe(1);
    expect(index.lowerBound(29)).toBe(1);
    expect(index.lowerBound(30)).toBe(2);
    expect(index.lowerBound(1000)).toBe(2);
  });

  it('大数组与随机高度下 lowerBound 与线性扫描一致', () => {
    const heights = Array.from({ length: 1000 }, (_, i) => ((i * 7919) % 53) + 1);
    const index = new HeightIndex(heights);
    const linear = (offset: number) => {
      let sum = 0;
      for (let i = 0; i < heights.length; i += 1) {
        sum += heights[i];
        if (sum > offset) return i;
      }
      return heights.length - 1;
    };
    for (let offset = 0; offset < index.total() + 10; offset += 37) {
      expect(index.lowerBound(offset)).toBe(linear(offset));
    }
  });

  it('空索引', () => {
    const index = HeightIndex.uniform(0, 44);
    expect(index.total()).toBe(0);
    expect(index.lowerBound(100)).toBe(0);
  });
});

describe('computeRowWindow', () => {
  const index = HeightIndex.uniform(100, 10);

  it('视口区间上下各扩 overscan', () => {
    expect(computeRowWindow(index, 200, 100, 50)).toEqual({ start: 15, end: 36 });
  });

  it('顶部与底部夹紧', () => {
    expect(computeRowWindow(index, 0, 100, 50)).toEqual({ start: 0, end: 16 });
    expect(computeRowWindow(index, 990, 100, 50)).toEqual({ start: 94, end: 100 });
  });

  it('空数据返回空窗口', () => {
    expect(computeRowWindow(HeightIndex.uniform(0, 10), 0, 100, 50)).toEqual({ start: 0, end: 0 });
  });

  it('sameWindow 比较', () => {
    expect(sameWindow({ start: 1, end: 2 }, { start: 1, end: 2 })).toBe(true);
    expect(sameWindow({ start: 1, end: 2 }, { start: 1, end: 3 })).toBe(false);
  });
});

describe('assignSlots', () => {
  it('首次分配按序占用槽位', () => {
    const map = assignSlots(new Map(), { start: 0, end: 3 }, 3);
    expect([...map.entries()]).toEqual([
      [0, 0],
      [1, 1],
      [2, 2],
    ]);
  });

  it('窗口平移时留在窗口内的行保持槽位，离开的槽位复用给新行', () => {
    const first = assignSlots(new Map(), { start: 0, end: 3 }, 3);
    const second = assignSlots(first, { start: 1, end: 4 }, 3);
    expect(second.get(1)).toBe(1);
    expect(second.get(2)).toBe(2);
    expect(second.get(3)).toBe(0);
    expect(second.has(0)).toBe(false);
  });

  it('池扩大时新槽位追加，超出池的旧槽位作废重分', () => {
    const first = assignSlots(new Map(), { start: 0, end: 2 }, 2);
    const grown = assignSlots(first, { start: 0, end: 4 }, 4);
    expect([...grown.values()].sort()).toEqual([0, 1, 2, 3]);
    expect(grown.get(0)).toBe(0);
    expect(grown.get(1)).toBe(1);

    const shrunk = assignSlots(grown, { start: 3, end: 4 }, 2);
    expect(shrunk.get(3)).toBe(0);
  });
});
