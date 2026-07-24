import { DataTable, SubTableSpec, TableColumn } from '@bestcoder/react-native-data-table';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fetchOrderItems, Order, OrderItem, ORDERS, STATUS_COLOR } from './data';

/** 异步主子表：展开行触发模拟取数，明细列按 colIndex 对齐父表列宽 */
export function SubTableDemo() {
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
      <Text style={styles.subtitle}>点击行展开异步子表（600ms 模拟延迟，按行缓存）</Text>
      <DataTable<Order, OrderItem[]>
        data={ORDERS}
        columns={columns}
        keyExtractor={(item) => item.id}
        striped
        maxHeight="100%"
        expandedRowType="sub-table"
        onExpandFetch={(record) => fetchOrderItems(record)}
        getSubTable={(record, index, items): SubTableSpec<OrderItem> => ({
          rows: items,
          columns: [
            { colIndex: 0, dataIndex: 'title' },
            { colIndex: 1, dataIndex: 'qty', align: 'center' },
            {
              colIndex: 2,
              align: 'right',
              render: (row) => <Text style={styles.amount}>¥{row.price.toFixed(2)}</Text>,
            },
            { colIndex: 3, dataIndex: 'sku', align: 'center' },
          ],
          cellTextStyle: styles.subCellText,
        })}
        isExpandedDataEmpty={(items) => !items || items.length === 0}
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
  subCellText: {
    fontSize: 13,
    color: '#6b7280',
  },
});
