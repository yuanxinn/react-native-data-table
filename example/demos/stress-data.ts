import type { TableColumn } from '@bestcoder/react-native-data-table';

export type StressRow = Record<string, string | number> & { id: string };

const WORDS = ['华东', '华北', '华南', '西南', '东北', '西北', '华中'];

/** 生成 rows 行 × cols 列的压测数据；列值长度参差，模拟真实报表 */
export function makeStressRows(rows: number, cols: number): StressRow[] {
  return Array.from({ length: rows }, (_, r) => {
    const row: StressRow = { id: `row-${r}` };
    for (let c = 0; c < cols; c += 1) {
      const seed = (r * 31 + c * 17) % 1000;
      row[`c${c}`] = c % 3 === 0 ? `${WORDS[seed % WORDS.length]}-${seed}` : seed * 1.5;
    }
    return row;
  });
}

export function makeStressColumns(cols: number): TableColumn<StressRow>[] {
  return [
    { title: 'ID', dataIndex: 'id', width: 90, fixed: 'left' },
    ...Array.from({ length: cols }, (_, c): TableColumn<StressRow> => ({
      title: `指标 ${c + 1}`,
      dataIndex: `c${c}`,
      align: c % 3 === 0 ? 'left' : 'right',
      minWidth: 88,
      sorter: c === 0,
    })),
    {
      title: '操作',
      dataIndex: 'op',
      width: 72,
      fixed: 'right',
      align: 'center',
      render: () => null,
    },
  ];
}
