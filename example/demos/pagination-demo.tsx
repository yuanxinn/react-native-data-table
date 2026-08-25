import { DataTable, TableColumn } from '@bestcoder/react-native-data-table';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Order, ORDERS, STATUS_COLOR } from './data';

type Mode = 'client' | 'server';

const ALL_ORDERS: Order[] = Array.from({ length: 6 }, (_, round) =>
  ORDERS.map((o) => ({ ...o, id: `${o.id}-${round}`, name: `${o.name}（批次 ${round + 1}）` })),
).flat();

/** 模拟服务端分页接口：按页返回 + 总数 */
function fetchPage(page: number, pageSize: number): Promise<{ rows: Order[]; total: number }> {
  const start = (page - 1) * pageSize;
  return new Promise((resolve) =>
    setTimeout(
      () => resolve({ rows: ALL_ORDERS.slice(start, start + pageSize), total: ALL_ORDERS.length }),
      400,
    ),
  );
}

/** 分页：前端切片（组件内部分页）与服务端分页（data 即当前页）两种模式；勾选跨页保留 */
export function PaginationDemo() {
  const [mode, setMode] = useState<Mode>('client');
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  // 服务端模式的受控状态
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [serverRows, setServerRows] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (mode !== 'server') return;
    let cancelled = false;
    setLoading(true);
    fetchPage(page, pageSize).then((res) => {
      if (cancelled) return;
      setServerRows(res.rows);
      setTotal(res.total);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [mode, page, pageSize]);

  const columns = useMemo<TableColumn<Order>[]>(
    () => [
      { title: '商品名称', dataIndex: 'name', fixed: 'left', minWidth: 140 },
      { title: '订单号', dataIndex: 'id', minWidth: 130 },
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

  const rowSelection = {
    selectedRowKeys: selectedKeys,
    onChange: (keys: string[]) => setSelectedKeys(keys),
  };

  return (
    <View style={styles.container}>
      <Text style={styles.subtitle}>
        已选 {selectedKeys.length} 行（跨页保留） ·{' '}
        {mode === 'client'
          ? '前端切片：传入全量数据，组件内部分页'
          : '服务端分页：data 只是当前页，total 决定页数'}
      </Text>
      <View style={styles.toolbar}>
        <ModeChip label="前端分页" active={mode === 'client'} onPress={() => setMode('client')} />
        <ModeChip label="服务端分页" active={mode === 'server'} onPress={() => setMode('server')} />
      </View>
      {mode === 'client' ? (
        <DataTable<Order>
          data={ALL_ORDERS}
          columns={columns}
          keyExtractor={(item) => item.id}
          striped
          maxHeight="100%"
          rowSelection={rowSelection}
          pagination={{
            defaultPageSize: 20,
            pageSizeOptions: [10, 20, 50],
            showTotal: (count, [from, to]) => `${from}-${to} / 共 ${count} 条`,
          }}
        />
      ) : (
        <DataTable<Order>
          data={serverRows}
          columns={columns}
          keyExtractor={(item) => item.id}
          striped
          maxHeight="100%"
          rowSelection={rowSelection}
          ListEmptyComponent={<Text style={styles.empty}>{loading ? '加载中…' : '暂无数据'}</Text>}
          pagination={{
            current: page,
            pageSize,
            total,
            pageSizeOptions: [10, 20, 50],
            showTotal: (count) => (loading ? '加载中…' : `共 ${count} 条`),
            onChange: (nextPage, nextSize) => {
              setPage(nextPage);
              setPageSize(nextSize);
            },
          }}
        />
      )}
    </View>
  );
}

function ModeChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.chip, active && styles.chipActive]}
      onPress={onPress}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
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
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#eef2ff',
  },
  chipActive: {
    backgroundColor: '#4338ca',
  },
  chipText: {
    fontSize: 12,
    color: '#4338ca',
  },
  chipTextActive: {
    color: '#ffffff',
  },
  amount: {
    fontVariant: ['tabular-nums'],
  },
  empty: {
    textAlign: 'center',
    paddingVertical: 24,
    color: '#6b7280',
  },
});
