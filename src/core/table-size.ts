import type { DimensionValue, ViewStyle } from 'react-native';

export type TableSizeMode = 'fixed' | 'cap' | 'fill';

/**
 * 高度语义：height 定死 > maxHeight 内自然撑高 > 默认随父 flex 撑满。
 * 两端共用同一份样式，保证同一调用在 Web 与 App 上表现一致。
 */
export function resolveTableSize(
  height?: DimensionValue,
  maxHeight?: DimensionValue,
): { mode: TableSizeMode; style: ViewStyle } {
  if (height != null) return { mode: 'fixed', style: { height } };
  if (maxHeight != null) return { mode: 'cap', style: { maxHeight, flexGrow: 1, flexShrink: 1 } };
  return { mode: 'fill', style: { flex: 1 } };
}
