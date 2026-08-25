import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import { NativeFixedPanel } from '../native/fixed-panel';
import { WebFixedPanel } from '../web/fixed-panel';

export interface FixedPanelProps {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/** 占满视口宽、横向固定不动的面板：展开详情、加载 / 错误 / 空态、页面级头尾 */
export const FixedPanel = Platform.OS === 'web' ? WebFixedPanel : NativeFixedPanel;
