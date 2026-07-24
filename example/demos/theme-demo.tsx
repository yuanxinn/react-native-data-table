import { DataTable, TableColumn } from '@bestcoder/react-native-data-table';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Order, ORDERS } from './data';

/** 主题与边框：主题色注入 + 全网格边框 + 自定义斑马纹 */
export function ThemeDemo() {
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
      { title: '状态', dataIndex: 'status', align: 'center' },
    ],
    [],
  );

  return (
    <View style={styles.container}>
      <Text style={styles.subtitle}>深色表头主题 · 竖线 + 外框 · 自定义斑马纹</Text>
      <DataTable<Order>
        data={ORDERS}
        columns={columns}
        keyExtractor={(item) => item.id}
        striped
        stripeColors={['#ffffff', '#f0fdf4']}
        maxHeight="100%"
        theme={{
          primary: '#059669',
          headerBg: '#064e3b',
          text: '#111827',
          line: '#d1fae5',
        }}
        headerTextStyle={styles.headerText}
        border={{ vertical: true, outer: true, color: '#a7f3d0' }}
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
  headerText: {
    color: '#ecfdf5',
  },
  amount: {
    fontVariant: ['tabular-nums'],
  },
});
