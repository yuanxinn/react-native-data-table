import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDataTableTheme } from '../theme';

/** 内置跨端 Checkbox：选中 / 半选 / 禁用，配色取自主题 */
export function Checkbox({
  checked,
  indeterminate,
  disabled,
  onPress,
}: {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useDataTableTheme();
  const active = checked || indeterminate;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: indeterminate ? 'mixed' : checked, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      style={[
        styles.box,
        { borderColor: theme.disabled, backgroundColor: theme.rowBg },
        active && { backgroundColor: theme.primary, borderColor: theme.primary },
        disabled && styles.disabled,
      ]}
    >
      {indeterminate ? (
        <View style={[styles.dash, { backgroundColor: theme.onPrimary }]} />
      ) : checked ? (
        <Text style={[styles.tick, { color: theme.onPrimary }]}>✓</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.4,
  },
  tick: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 14,
  },
  dash: {
    width: 10,
    height: 2,
    borderRadius: 1,
  },
});
