import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { SortOrder } from '../types';
import { SORT_ICON_WIDTH } from './cell';

/** 可排序表头：内容 + 上下箭头，点击轮转 null → ascend → descend → null */
export function SortableTitle({
  order,
  onPress,
  idleColor,
  activeColor,
  renderSortIcon,
  children,
}: {
  order: SortOrder;
  onPress: () => void;
  idleColor: string;
  activeColor: string;
  renderSortIcon?: (order: SortOrder) => ReactNode;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="轮转排序：升序、降序、取消"
      style={styles.row}
      hitSlop={6}
      onPress={onPress}
    >
      {children}
      {renderSortIcon ? (
        renderSortIcon(order)
      ) : (
        <View style={styles.iconBox}>
          <Text style={[styles.caret, { color: order === 'ascend' ? activeColor : idleColor }]}>
            ▲
          </Text>
          <Text style={[styles.caret, { color: order === 'descend' ? activeColor : idleColor }]}>
            ▼
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: SORT_ICON_WIDTH,
    alignItems: 'center',
  },
  caret: {
    fontSize: 8,
    lineHeight: 9,
  },
});
