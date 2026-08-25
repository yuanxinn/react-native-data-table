import { View } from 'react-native';

import type { FixedPanelProps } from '../components/fixed-panel';
import { useTableConfig } from '../components/table-config';
import { STICKY_LEFT } from './dom';

/** 视口宽的 sticky 面板：内容宽度 ≥ 视口时始终贴着视口左缘 */
export function WebFixedPanel({ style, children }: FixedPanelProps) {
  const { containerWidth, layout } = useTableConfig();
  return (
    <View style={[STICKY_LEFT, { width: containerWidth || layout.totalWidth }, style]}>
      {children}
    </View>
  );
}
