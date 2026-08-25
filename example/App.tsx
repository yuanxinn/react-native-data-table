import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text } from 'react-native';

import { BasicDemo } from './demos/basic-demo';
import { ExpandAnimationDemo } from './demos/expand-animation-demo';
import { PaginationDemo } from './demos/pagination-demo';
import { SelectionMergeDemo } from './demos/selection-merge-demo';
import { StressDemo } from './demos/stress-demo';
import { SubTableDemo } from './demos/sub-table-demo';
import { ThemeDemo } from './demos/theme-demo';

const DEMOS = [
  { key: 'basic', label: '综合', component: BasicDemo },
  { key: 'stress', label: '压测', component: StressDemo },
  { key: 'pagination', label: '分页', component: PaginationDemo },
  { key: 'sub-table', label: '异步子表', component: SubTableDemo },
  { key: 'expand-animation', label: '展开动画', component: ExpandAnimationDemo },
  { key: 'selection', label: '选择合并', component: SelectionMergeDemo },
  { key: 'theme', label: '主题边框', component: ThemeDemo },
] as const;

type DemoKey = (typeof DEMOS)[number]['key'];

export default function App() {
  const [active, setActive] = useState<DemoKey>('basic');
  const ActiveDemo = DEMOS.find((d) => d.key === active)!.component;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <Text style={styles.title}>DataTable 示例</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabs}
        contentContainerStyle={styles.tabsContent}
      >
        {DEMOS.map((demo) => (
          <Pressable
            key={demo.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: demo.key === active }}
            style={[styles.tab, demo.key === active && styles.tabActive]}
            onPress={() => setActive(demo.key)}
          >
            <Text style={[styles.tabText, demo.key === active && styles.tabTextActive]}>
              {demo.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <ActiveDemo />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  tabs: {
    flexGrow: 0,
    paddingTop: 10,
  },
  tabsContent: {
    gap: 8,
    paddingHorizontal: 16,
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
  },
  tabActive: {
    backgroundColor: '#111827',
  },
  tabText: {
    fontSize: 13,
    color: '#374151',
  },
  tabTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
});
