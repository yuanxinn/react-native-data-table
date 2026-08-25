import { DataTable, TableColumn } from '@bestcoder/react-native-data-table';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Order, ORDERS, STATUS_COLOR } from './data';

const DURATIONS = [
  { label: '关闭动画', value: 0 },
  { label: '快 100ms', value: 100 },
  { label: '默认 200ms', value: 200 },
  { label: '慢 500ms', value: 500 },
] as const;

/** 展开动画：expandAnimationDuration 时长切换，感受展开/折叠过渡 */
export function ExpandAnimationDemo() {
  const [duration, setDuration] = useState(200);

  const columns = useMemo<TableColumn<Order>[]>(
    () => [
      { title: '商品名称', dataIndex: 'name', fixed: 'left', minWidth: 120 },
      { title: '分类', dataIndex: 'category', align: 'center' },
      {
        title: '金额',
        dataIndex: 'amount',
        align: 'right',
        render: (record) => <Text style={styles.amount}>¥{record.amount.toFixed(2)}</Text>,
      },
      {
        title: '状态',
        dataIndex: 'status',
        align: 'center',
        render: (record) => (
          <Text style={{ color: STATUS_COLOR[record.status] }}>{record.status}</Text>
        ),
      },
    ],
    [],
  );

  return (
    <View style={styles.container}>
      <Text style={styles.subtitle}>
        点击行展开详情 · 切换动画时长对比手感（0 = 直接挂载/卸载）
      </Text>
      <View style={styles.toolbar}>
        {DURATIONS.map((d) => (
          <Pressable
            key={d.value}
            accessibilityRole="button"
            accessibilityState={{ selected: d.value === duration }}
            style={[styles.toolButton, d.value === duration && styles.toolButtonActive]}
            onPress={() => setDuration(d.value)}
          >
            <Text
              style={[styles.toolButtonText, d.value === duration && styles.toolButtonTextActive]}
            >
              {d.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <DataTable<Order>
        data={ORDERS}
        columns={columns}
        keyExtractor={(item) => item.id}
        striped
        maxHeight="100%"
        expandAnimationDuration={duration}
        renderExpandedRow={(record) => (
          <View style={styles.expanded}>
            <Text style={styles.expandedTitle}>订单号：{record.id}</Text>
            <Text>商品：{record.name}</Text>
            <Text>分类：{record.category}</Text>
            <Text>金额：¥{record.amount.toFixed(2)}</Text>
            <Text style={{ color: STATUS_COLOR[record.status] }}>状态：{record.status}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  subtitle: {
    fontSize: 12,
    color: '#6b7280',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  toolButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#eef2ff',
  },
  toolButtonActive: {
    backgroundColor: '#4338ca',
  },
  toolButtonText: {
    fontSize: 12,
    color: '#4338ca',
  },
  toolButtonTextActive: {
    color: '#ffffff',
  },
  amount: {
    fontVariant: ['tabular-nums'],
  },
  expanded: {
    padding: 12,
    gap: 4,
    backgroundColor: '#f9fafb',
  },
  expandedTitle: {
    fontWeight: '600',
  },
});
