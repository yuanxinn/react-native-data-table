import type { ReactNode } from 'react';
import { Platform } from 'react-native';

import { NativeFixedGroup } from '../native/fixed-group';
import type { FixedSide } from '../types';
import { WebFixedGroup } from '../web/fixed-group';

export interface FixedGroupProps {
  side: FixedSide;
  /** 与所在行同底色，否则横滑时下层单元格透出 */
  backgroundColor: string;
  /** 表头的固定组要压在数据行的固定组之上 */
  header?: boolean;
  children: ReactNode;
}

/**
 * 固定列组：一行里所有左固定（或右固定）单元格的容器。
 * Web 用 CSS sticky 钉住；App 端用 reanimated 按横向偏移做 translateX 跟随。
 * 以组而非单元格为单位钉住，sticky / 动画节点数量与固定列数无关。
 */
export const FixedGroup = Platform.OS === 'web' ? WebFixedGroup : NativeFixedGroup;
