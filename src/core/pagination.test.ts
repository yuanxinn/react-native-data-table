import { buildPageItems, resolvePagination, slicePage } from './pagination';

describe('resolvePagination', () => {
  it('计算页数与当前页覆盖区间', () => {
    expect(resolvePagination({ current: 2, pageSize: 10, total: 25 })).toEqual({
      current: 2,
      pageSize: 10,
      total: 25,
      pageCount: 3,
      range: [11, 20],
    });
    expect(resolvePagination({ current: 3, pageSize: 10, total: 25 }).range).toEqual([21, 25]);
  });

  it('页码越界时夹紧；空数据保持 1 页且区间为 [0, 0]', () => {
    expect(resolvePagination({ current: 9, pageSize: 10, total: 25 }).current).toBe(3);
    expect(resolvePagination({ current: 0, pageSize: 10, total: 25 }).current).toBe(1);
    expect(resolvePagination({ current: 1, pageSize: 10, total: 0 })).toMatchObject({
      pageCount: 1,
      range: [0, 0],
    });
  });

  it('非法 pageSize 回退为默认值', () => {
    expect(resolvePagination({ current: 1, pageSize: 0, total: 5 }).pageSize).toBe(20);
    expect(resolvePagination({ current: 1, pageSize: Number.NaN, total: 5 }).pageSize).toBe(20);
  });
});

describe('slicePage', () => {
  it('按页切片', () => {
    const data = [1, 2, 3, 4, 5];
    expect(slicePage(data, 1, 2)).toEqual([1, 2]);
    expect(slicePage(data, 3, 2)).toEqual([5]);
    expect(slicePage(data, 4, 2)).toEqual([]);
  });
});

describe('buildPageItems', () => {
  it('总页数不超过 7 时全部展示', () => {
    expect(buildPageItems(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(buildPageItems(1, 1)).toEqual([1]);
  });

  it('靠近首尾展示连续 5 页，居中展示当前页前后各一页，其余折叠', () => {
    expect(buildPageItems(2, 20)).toEqual([1, 2, 3, 4, 5, 'gap-after', 20]);
    expect(buildPageItems(4, 20)).toEqual([1, 2, 3, 4, 5, 'gap-after', 20]);
    expect(buildPageItems(5, 20)).toEqual([1, 'gap-before', 4, 5, 6, 'gap-after', 20]);
    expect(buildPageItems(17, 20)).toEqual([1, 'gap-before', 16, 17, 18, 19, 20]);
    expect(buildPageItems(20, 20)).toEqual([1, 'gap-before', 16, 17, 18, 19, 20]);
  });
});
