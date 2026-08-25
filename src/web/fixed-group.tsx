import { StyleSheet, View } from 'react-native';

import type { FixedGroupProps } from '../components/fixed-group';
import { STICKY_LEFT, STICKY_RIGHT } from './dom';

/** 单个滚动容器内的 CSS sticky：浏览器合成器负责钉住，滚动路径上没有任何 JS */
export function WebFixedGroup({ side, backgroundColor, header, children }: FixedGroupProps) {
  return (
    <View
      style={[
        styles.group,
        side === 'left' ? STICKY_LEFT : STICKY_RIGHT,
        { backgroundColor, zIndex: header ? 3 : 2 },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
  },
});
