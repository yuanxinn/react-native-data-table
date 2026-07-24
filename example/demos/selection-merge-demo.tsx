import { DataTable, TableColumn } from '@bestcoder/react-native-data-table';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Order, ORDERS, STATUS_COLOR } from './data';

/** 选择列合并：选择框并入「商品名称」列，已取消订单禁用选择 */
export function SelectionMergeDemo() {
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  const columns = useMemo<TableColumn<Order>[]>(
    () => [
      { title: '商品名称', dataIndex: 'name', fixed: 'left', minWidth: 140 },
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
        已选 {selectedKeys.length} 行 · 选择框合并进名称列 · 「已取消」行禁用选择
      </Text>
      <DataTable<Order>
        data={ORDERS}
        columns={columns}
        keyExtractor={(item) => item.id}
        striped
        maxHeight="100%"
        rowSelection={{
          selectedRowKeys: selectedKeys,
          onChange: (keys) => setSelectedKeys(keys),
          mergeIntoDataIndex: 'name',
          getCheckboxProps: (record) => ({ disabled: record.status === '已取消' }),
        }}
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
  amount: {
    fontVariant: ['tabular-nums'],
  },
});
