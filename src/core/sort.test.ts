import { nextSortOrder, sortOrderOf } from './sort';

describe('sort', () => {
  it('排序轮转 null → ascend → descend → null', () => {
    expect(nextSortOrder(null)).toBe('ascend');
    expect(nextSortOrder('ascend')).toBe('descend');
    expect(nextSortOrder('descend')).toBeNull();
  });

  it('只有当前排序列才有排序态', () => {
    expect(sortOrderOf({ dataIndex: 'a', order: 'descend' }, 'a')).toBe('descend');
    expect(sortOrderOf({ dataIndex: 'a', order: 'descend' }, 'b')).toBeNull();
    expect(sortOrderOf(undefined, 'a')).toBeNull();
  });
});
