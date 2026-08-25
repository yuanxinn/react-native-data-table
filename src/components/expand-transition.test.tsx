import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ExpandTransition } from './expand-transition';

const DURATION = 200;

function node(expanded: boolean, duration = DURATION) {
  return (
    <ExpandTransition expanded={expanded} duration={duration}>
      <Text>展开内容</Text>
    </ExpandTransition>
  );
}

/** 触发内容层的 onLayout（渲染树里恰有一个挂 onLayout 的节点） */
async function fireContentLayout(height: number) {
  const measurer = screen.root!.queryAll((i) => typeof i.props.onLayout === 'function')[0];
  await fireEvent(measurer, 'layout', { nativeEvent: { layout: { height } } });
}

// reanimated 在 Jest 里是替身：动画立即到达终值，这里只验证挂载 / 卸载与结构
describe('ExpandTransition', () => {
  it('折叠态不挂载子树', async () => {
    await render(node(false));
    expect(screen.queryByText('展开内容')).toBeNull();
  });

  it('初始即展开（复用重挂）直接呈现，内容层处于常规流', async () => {
    await render(node(true));
    expect(screen.getByText('展开内容')).toBeTruthy();
    const content = screen.root!.queryAll((i) => typeof i.props.onLayout === 'function')[0];
    expect(content.props.style).toBeUndefined();
  });

  it('展开：先绝对定位量高，onLayout 后起动画，播完回到常规流', async () => {
    const { rerender } = await render(node(false));
    await rerender(node(true));
    expect(screen.getByText('展开内容')).toBeTruthy();
    const floating = screen.root!.queryAll((i) => typeof i.props.onLayout === 'function')[0];
    expect(floating.props.style).toMatchObject({ position: 'absolute' });

    await fireContentLayout(80);
    const settled = screen.root!.queryAll((i) => typeof i.props.onLayout === 'function')[0];
    expect(settled.props.style).toBeUndefined();
  });

  it('折叠：动画播完卸载子树', async () => {
    const { rerender } = await render(node(true));
    await fireContentLayout(80);
    await rerender(node(false));
    expect(screen.queryByText('展开内容')).toBeNull();
  });

  it('duration=0 关闭动画：直接挂载 / 卸载', async () => {
    const { rerender } = await render(node(false, 0));
    await rerender(node(true, 0));
    expect(screen.getByText('展开内容')).toBeTruthy();
    await rerender(node(false, 0));
    expect(screen.queryByText('展开内容')).toBeNull();
  });
});
