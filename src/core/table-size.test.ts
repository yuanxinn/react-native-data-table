import { resolveTableSize } from './table-size';

describe('resolveTableSize', () => {
  it('height 优先于 maxHeight', () => {
    expect(resolveTableSize(300, 500)).toEqual({ mode: 'fixed', style: { height: 300 } });
  });

  it('maxHeight 在父 flex 内撑高但不超过上限', () => {
    expect(resolveTableSize(undefined, '100%')).toEqual({
      mode: 'cap',
      style: { maxHeight: '100%', flexGrow: 1, flexShrink: 1 },
    });
  });

  it('默认随父 flex 撑满', () => {
    expect(resolveTableSize()).toEqual({ mode: 'fill', style: { flex: 1 } });
  });
});
