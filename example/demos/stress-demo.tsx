import { DataTable } from '@bestcoder/react-native-data-table';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FpsMeter } from './fps-meter';
import { makeStressColumns, makeStressRows } from './stress-data';

const ROW_OPTIONS = [1000, 5000, 20000] as const;
const COL_OPTIONS = [20, 40] as const;

/** 压测：大数据量 × 多列 + 左右固定列，真机上横向 / 纵向滑动看帧率与跟手 */
export function StressDemo() {
  const [rows, setRows] = useState<number>(5000);
  const [cols, setCols] = useState<number>(20);

  const data = useMemo(() => makeStressRows(rows, cols), [rows, cols]);
  const columns = useMemo(() => makeStressColumns(cols), [cols]);

  return (
    <View style={styles.container}>
      <Text style={styles.subtitle}>
        {rows} 行 × {cols + 2} 列 · 左右固定列 · 点击行展开 ·
        观察横向滑动是否跟手、快速纵向滑动是否掉帧
      </Text>
      <View style={styles.toolbar}>
        {ROW_OPTIONS.map((n) => (
          <Chip key={n} label={`${n} 行`} active={n === rows} onPress={() => setRows(n)} />
        ))}
        {COL_OPTIONS.map((n) => (
          <Chip key={n} label={`${n} 列`} active={n === cols} onPress={() => setCols(n)} />
        ))}
      </View>
      <View style={styles.tableWrap}>
        <DataTable
          data={data}
          columns={columns}
          keyExtractor={(item) => item.id}
          striped
          highlightOnRowPress
          maxHeight="100%"
          renderExpandedRow={(record) => (
            <View style={styles.expanded}>
              <Text>展开：{record.id}</Text>
            </View>
          )}
        />
        <FpsMeter />
      </View>
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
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
    flexWrap: 'wrap',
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
  tableWrap: {
    flex: 1,
  },
  expanded: {
    padding: 12,
    backgroundColor: '#f9fafb',
  },
});
