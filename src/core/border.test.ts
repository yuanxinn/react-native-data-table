import { resolveBorder } from './border';

const LINE = '#EEEFF3';
const HAIRLINE = 0.5;

describe('resolveBorder', () => {
  it('省略时仅开启行分隔横线；true 等同省略', () => {
    const res = resolveBorder(undefined, LINE, HAIRLINE);
    expect(res.row).toEqual({ borderBottomWidth: HAIRLINE, borderBottomColor: LINE });
    expect(res.cell).toBeNull();
    expect(res.outer).toBeNull();
    expect(resolveBorder(true, LINE, HAIRLINE)).toEqual(res);
  });

  it('false 时三类线全部关闭', () => {
    expect(resolveBorder(false, LINE, HAIRLINE)).toEqual({ row: null, cell: null, outer: null });
  });

  it('对象配置三类线独立开关，共用自定义 color 与 width', () => {
    const res = resolveBorder(
      { color: '#FF0000', width: 2, horizontal: true, vertical: true, outer: true },
      LINE,
      HAIRLINE,
    );
    expect(res.row).toEqual({ borderBottomWidth: 2, borderBottomColor: '#FF0000' });
    expect(res.cell).toEqual({ borderRightWidth: 2, borderRightColor: '#FF0000' });
    expect(res.outer).toEqual({ borderWidth: 2, borderColor: '#FF0000' });
  });

  it('可单独关闭横线、开启竖线，未传色宽时用注入的默认值', () => {
    const res = resolveBorder({ horizontal: false, vertical: true }, LINE, HAIRLINE);
    expect(res.row).toBeNull();
    expect(res.cell).toEqual({ borderRightWidth: HAIRLINE, borderRightColor: LINE });
    expect(res.outer).toBeNull();
  });
});
