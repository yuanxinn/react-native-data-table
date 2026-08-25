import { memo } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { buildPageItems } from '../core/pagination';
import type { PaginationState } from '../core/pagination';
import { useDataTableTheme } from '../theme';
import type { PaginationConfig } from '../types';

const defaultPageSizeLabel = (size: number) => `${size} 条/页`;

function PageButton({
  label,
  active,
  disabled,
  onPress,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useDataTableTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={[
        styles.button,
        { borderColor: theme.line },
        active && { backgroundColor: theme.primary, borderColor: theme.primary },
        disabled && styles.buttonDisabled,
      ]}
    >
      <Text style={[styles.buttonText, { color: active ? theme.onPrimary : theme.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** 内置分页器：页码 + 上下页 + 可选的每页条数切换与总数文案；固定在表格底部、不随内容滚动 */
function PaginationInner({
  state,
  config,
  onChange,
}: {
  state: PaginationState;
  config: PaginationConfig;
  onChange: (page: number, pageSize: number) => void;
}) {
  const theme = useDataTableTheme();
  const { current, pageSize, pageCount, total, range } = state;

  if (config.render) {
    return (
      <>
        {config.render({
          current,
          pageSize,
          total,
          pageCount,
          range,
          pageSizeOptions: config.pageSizeOptions,
          onChange,
        })}
      </>
    );
  }

  const totalNode: ReactNode = config.showTotal ? config.showTotal(total, range) : null;
  const sizeOptions =
    config.pageSizeOptions && config.pageSizeOptions.length > 1 ? config.pageSizeOptions : null;
  const sizeLabel = config.pageSizeLabel ?? defaultPageSizeLabel;

  return (
    <View
      role="navigation"
      style={[
        styles.bar,
        { borderTopColor: theme.line, backgroundColor: theme.rowBg },
        config.style,
      ]}
    >
      {totalNode != null ? (
        typeof totalNode === 'string' || typeof totalNode === 'number' ? (
          <Text style={[styles.total, { color: theme.textSecondary }]}>{totalNode}</Text>
        ) : (
          totalNode
        )
      ) : null}
      <View style={styles.group}>
        <PageButton
          label="‹"
          disabled={current <= 1}
          onPress={() => onChange(current - 1, pageSize)}
        />
        {buildPageItems(current, pageCount).map((item) =>
          typeof item === 'number' ? (
            <PageButton
              key={item}
              label={String(item)}
              active={item === current}
              onPress={() => onChange(item, pageSize)}
            />
          ) : (
            <Text key={item} style={[styles.ellipsis, { color: theme.textSecondary }]}>
              …
            </Text>
          ),
        )}
        <PageButton
          label="›"
          disabled={current >= pageCount}
          onPress={() => onChange(current + 1, pageSize)}
        />
      </View>
      {sizeOptions ? (
        <View style={styles.group}>
          {sizeOptions.map((size) => (
            <PageButton
              key={size}
              label={sizeLabel(size)}
              active={size === pageSize}
              onPress={() => onChange(current, size)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export const Pagination = memo(PaginationInner);

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  total: {
    fontSize: 12,
    marginRight: 'auto',
  },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  button: {
    minWidth: 32,
    height: 32,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    fontSize: 13,
  },
  ellipsis: {
    fontSize: 13,
    paddingHorizontal: 2,
  },
});
