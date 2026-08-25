import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import { NativeIndependentScroller } from '../native/independent-scroller';
import { WebIndependentScroller } from '../web/independent-scroller';

export interface IndependentScrollerProps {
  contentWidth: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/** 子表独立横滚（subTableSyncScroll = false）：视口宽的固定面板内嵌一个自己的横向滚动器 */
export const IndependentScroller =
  Platform.OS === 'web' ? WebIndependentScroller : NativeIndependentScroller;
