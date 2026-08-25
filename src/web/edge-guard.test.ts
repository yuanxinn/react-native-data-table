import { EDGE_GUARD_SLOP, HorizontalEdgeGuard } from './edge-guard';

function createGuard(scrollLeft: number, maxScrollLeft: number) {
  const scroller = { scrollLeft, maxScrollLeft };
  return { guard: new HorizontalEdgeGuard(() => scroller), scroller };
}

const FAR = EDGE_GUARD_SLOP * 3;

describe('HorizontalEdgeGuard', () => {
  it('阈值内的位移不做判定', () => {
    const { guard } = createGuard(0, 500);
    guard.start(1, 100, 100);
    expect(guard.move(1, 100 + EDGE_GUARD_SLOP - 1, 100)).toBe(false);
    expect(guard.phase).toBe('pending');
  });

  it('纵向为主的手势交给浏览器，之后的横向位移也不再拦', () => {
    const { guard } = createGuard(0, 500);
    guard.start(1, 100, 100);
    expect(guard.move(1, 102, 100 + FAR)).toBe(false);
    expect(guard.phase).toBe('released');
    expect(guard.move(1, 100 + FAR * 4, 100 + FAR)).toBe(false);
  });

  it('左缘往右拖、右缘往左拖、不可横滚时拦截，且本次触摸持续拦截', () => {
    const cases: [number, number, number][] = [
      [0, 500, FAR],
      [500, 500, -FAR],
      [0, 0, FAR],
      [0, 0, -FAR],
      [0.5, 500, FAR],
      [499.5, 500, -FAR],
    ];
    cases.forEach(([scrollLeft, max, dx]) => {
      const { guard } = createGuard(scrollLeft, max);
      guard.start(1, 100, 100);
      expect(guard.move(1, 100 + dx, 101)).toBe(true);
      expect(guard.phase).toBe('blocking');
      // 折返也不放行：浏览器中途接管后仍会撞边回弹
      expect(guard.move(1, 100 - dx, 101)).toBe(true);
    });
  });

  it('边缘往内拖、中间位置任意横拖都放行', () => {
    const inward = createGuard(0, 500);
    inward.guard.start(1, 100, 100);
    expect(inward.guard.move(1, 100 - FAR, 100)).toBe(false);
    expect(inward.guard.phase).toBe('released');

    const middle = createGuard(200, 500);
    middle.guard.start(1, 100, 100);
    expect(middle.guard.move(1, 100 + FAR, 100)).toBe(false);
    expect(middle.guard.phase).toBe('released');
  });

  it('只跟踪第一根手指；第二根落下即放行', () => {
    const { guard } = createGuard(0, 500);
    guard.start(1, 100, 100);
    expect(guard.move(2, 100 + FAR, 100)).toBe(false);
    guard.start(2, 300, 100);
    expect(guard.phase).toBe('released');
    expect(guard.move(1, 100 + FAR, 100)).toBe(false);
  });

  it('抬起 / 取消后回到 idle，下一次触摸重新读取滚动位置', () => {
    const { guard, scroller } = createGuard(0, 500);
    guard.start(1, 100, 100);
    guard.end(2);
    expect(guard.phase).toBe('pending');
    guard.end(1);
    expect(guard.phase).toBe('idle');

    scroller.scrollLeft = 200;
    guard.start(3, 100, 100);
    expect(guard.move(3, 100 + FAR, 100)).toBe(false);
    guard.cancel();
    expect(guard.phase).toBe('idle');
  });

  it('滚动容器不存在时不进入跟踪', () => {
    const guard = new HorizontalEdgeGuard(() => null);
    guard.start(1, 0, 0);
    expect(guard.phase).toBe('idle');
    expect(guard.move(1, FAR, 0)).toBe(false);
  });
});
