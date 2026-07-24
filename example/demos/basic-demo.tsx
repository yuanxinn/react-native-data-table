import {
  DataTable,
  DataTableHandle,
  SortParams,
  TableColumn,
} from '@bestcoder/react-native-data-table';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Order, ORDERS, STATUS_COLOR } from './data';

/** 综合：行选择 + 受控排序 + 自定义展开面板 + 命令式滚动句柄 */
export function BasicDemo() {
  const tableRef = useRef<DataTableHandle>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [sort, setSort] = useState<SortParams>({ dataIndex: '', order: null });

  const columns = useMemo<TableColumn<Order>[]>(
    () => [
      { title: '商品名称', dataIndex: 'name', fixed: 'left', minWidth: 120 },
      { title: '分类', dataIndex: 'category', align: 'center' },
      {
        title: '金额',
        dataIndex: 'amount',
        align: 'right',
        sorter: true,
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

  const data = useMemo(() => {
    if (sort.dataIndex !== 'amount' || !sort.order) return ORDERS;
    const sorted = [...ORDERS].sort((a, b) => a.amount - b.amount);
    return sort.order === 'ascend' ? sorted : sorted.reverse();
  }, [sort]);

  return (
    <View style={styles.container}>
      <Text style={styles.subtitle}>
        已选 {selectedKeys.length} 行 · 点击「金额」表头排序 · 点击行展开详情
      </Text>
      <View style={styles.toolbar}>
        <ToolButton label="回顶" onPress={() => tableRef.current?.scrollToTop()} />
        <ToolButton label="到底" onPress={() => tableRef.current?.scrollToEnd()} />
        <ToolButton label="第 30 行" onPress={() => tableRef.current?.scrollToIndex(29, true)} />
        <ToolButton label="横向归零" onPress={() => tableRef.current?.scrollToLeft()} />
        <ToolButton label="全选" onPress={() => tableRef.current?.selectAll()} />
        <ToolButton label="清空" onPress={() => tableRef.current?.clearSelection()} />
      </View>
      <DataTable<Order>
        ref={tableRef}
        data={data}
        columns={columns}
        keyExtractor={(item) => item.id}
        striped
        maxHeight="100%"
        rowSelection={{
          selectedRowKeys: selectedKeys,
          onChange: (keys) => setSelectedKeys(keys),
        }}
        onSort={(params) => {
          setSort(params);
          tableRef.current?.scrollToTop();
        }}
        currentSort={sort}
        renderExpandedRow={(record) => (
          <View style={styles.expanded}>
            <Text>订单号：{record.id}</Text>
            <Text>
              {record.name} / {record.category} / ¥{record.amount.toFixed(2)}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

function ToolButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" style={styles.toolButton} onPress={onPress}>
      <Text style={styles.toolButtonText}>{label}</Text>
    </Pressable>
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
  toolButtonText: {
    fontSize: 12,
    color: '#4338ca',
  },
  amount: {
    fontVariant: ['tabular-nums'],
  },
  expanded: {
    padding: 12,
    gap: 4,
    backgroundColor: '#f9fafb',
  },
});
