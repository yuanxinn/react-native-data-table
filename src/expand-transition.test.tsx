import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { ExpandTransition } from './expand-transition';

jest.useFakeTimers();

const DURATION = 200;

function node(expanded: boolean, duration = DURATION) {
  return (
    <ExpandTransition expanded={expanded} duration={duration}>
      <Text>展开内容</Text>
    </ExpandTransition>
  );
}

/** 触发内层测量视图的 onLayout（渲染树里恰有一个挂 onLayout 的节点） */
async function fireContentLayout(height: number) {
  const measurer = screen.root!.queryAll((i) => typeof i.props.onLayout === 'function')[0];
  await fireEvent(measurer, 'layout', { nativeEvent: { layout: { height } } });
}

async function runAnimation() {
  await act(() => jest.advanceTimersByTime(DURATION + 50));
}

describe('ExpandTransition', () => {
  it('折叠态不挂载子树', async () => {
    await render(node(false));
    expect(screen.queryByText('展开内容')).toBeNull();
  });

  it('初始即展开（回收复用重挂）直接呈现，不必等动画', async () => {
    await render(node(true));
    expect(screen.getByText('展开内容')).toBeTruthy();
  });

  it('展开：挂载 → onLayout 测高 → 动画播完仍在', async () => {
    const { rerender } = await render(node(false));
    await rerender(node(true));
    expect(screen.getByText('展开内容')).toBeTruthy();
    await fireContentLayout(80);
    await runAnimation();
    expect(screen.getByText('展开内容')).toBeTruthy();
  });

  it('折叠：动画播放期间子树仍挂载，播完卸载', async () => {
    const { rerender } = await render(node(true));
    await fireContentLayout(80);
    await rerender(node(false));
    expect(screen.getByText('展开内容')).toBeTruthy();
    await runAnimation();
    expect(screen.queryByText('展开内容')).toBeNull();
  });

  it('折叠动画中重新展开：不卸载', async () => {
    const { rerender } = await render(node(true));
    await fireContentLayout(80);
    await rerender(node(false));
    await act(() => jest.advanceTimersByTime(DURATION / 2));
    await rerender(node(true));
    await runAnimation();
    expect(screen.getByText('展开内容')).toBeTruthy();
  });

  it('补间逐帧提交中间高度（回归：高度必须走渲染管线，Fabric 下直改属性不重排）', async () => {
    const { rerender } = await render(node(false));
    await rerender(node(true));
    await fireContentLayout(100);
    await act(() => jest.advanceTimersByTime(DURATION / 2));
    // 裁剪容器 = 测量视图（挂 onLayout 的内层 View）的父级
    const clip = screen.root!.queryAll((i) => typeof i.props.onLayout === 'function')[0].parent!;
    const midHeight = StyleSheet.flatten(clip.props.style).height as number;
    expect(midHeight).toBeGreaterThan(0);
    expect(midHeight).toBeLessThan(100);

    await runAnimation();
    // settled 后高度放开为 auto（不再内联 height）
    expect(StyleSheet.flatten(clip.props.style)?.height).toBeUndefined();
  });

  it('duration=0 关闭动画：直接挂载/卸载', async () => {
    const { rerender } = await render(node(false, 0));
    await rerender(node(true, 0));
    expect(screen.getByText('展开内容')).toBeTruthy();
    await rerender(node(false, 0));
    expect(screen.queryByText('展开内容')).toBeNull();
  });
});
