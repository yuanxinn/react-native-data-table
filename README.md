# @bestcoder/react-native-data-table

简体中文 | [English](./README.en.md)

[![npm version](https://img.shields.io/npm/v/%40bestcoder%2Freact-native-data-table.svg)](https://www.npmjs.com/package/@bestcoder/react-native-data-table)
[![license](https://img.shields.io/npm/l/%40bestcoder%2Freact-native-data-table.svg)](https://www.npmjs.com/package/@bestcoder/react-native-data-table)
[![npm downloads](https://img.shields.io/npm/dm/%40bestcoder%2Freact-native-data-table.svg)](https://www.npmjs.com/package/@bestcoder/react-native-data-table)

面向 React Native、Expo 与 React Native Web 的高性能数据表格。内置横纵滚动、固定列、自适应列宽、行选择、受控排序、分页、展开行、异步子表、主题与边框配置；同一份调用代码在 iOS、Android 与移动端浏览器上表现一致。

## 特性

- **App 端**：FlashList v2 纵向虚拟化，横向滚动与固定列跟随由 Reanimated 在 UI 线程驱动。
- **Web 端**：单个原生滚动容器，表头与固定列走 CSS `sticky`，纵向自研虚拟化；滚动路径上没有任何 JS 状态更新，真机浏览器横滑不掉帧、到边不回弹。
- `fixed: 'left' | 'right'` 左右固定列，按组钉住，固定列数量不影响开销。
- 按真实渲染内容离屏测量自适应列宽，支持 `minWidth` 与定宽列，`remeasureKey` 原地重测。
- 受控行选择、全选 / 半选、禁用行、自定义 Checkbox、选择列合并进数据列。
- 受控三态排序：`null → ascend → descend → null`。
- 分页：前端切片或服务端分页，内置可主题化的分页器，可完全自定义。
- 自定义展开面板或异步联动子表，展开 / 折叠过渡在 UI 线程播放。
- 可配置主题、斑马纹、按压高亮、单元格样式和网格边框。
- TypeScript 类型随包发布，ESM + CommonJS 双格式产物。

## 兼容性

| 环境                      | 支持范围                           |
| ------------------------- | ---------------------------------- |
| Expo                      | SDK 54+（示例工程为 SDK 57）       |
| React Native              | `>=0.81.0`，仅支持新架构（Fabric） |
| React                     | `>=19.0.0 <20`                     |
| `@shopify/flash-list`     | `>=2.2.1 <3`                       |
| `react-native-reanimated` | `>=4.1.0 <5`                       |
| `react-native-worklets`   | `>=0.5.0`                          |
| Node.js                   | `>=22.13.0`                        |
| 平台                      | iOS / Android / Web                |

Web 端目标环境为 iOS Safari、Android Chrome 以及微信 / 企业微信 / 钉钉等内嵌 WebView，桌面浏览器同样可用；宿主项目需已配置 React Native Web（Expo 项目默认包含）。

## 安装

### Expo

```bash
npx expo install @shopify/flash-list react-native-reanimated react-native-worklets
npm install @bestcoder/react-native-data-table
```

`babel-preset-expo` 会自动接入 worklets 插件，无需额外配置。

### React Native（bare）

```bash
npm install @bestcoder/react-native-data-table @shopify/flash-list react-native-reanimated react-native-worklets
```

按 [Reanimated 安装指南](https://docs.swmansion.com/react-native-reanimated/docs/fundamentals/getting-started) 配置 Babel 插件并重新构建原生工程。本包没有自定义原生模块，原生端要求完全取决于这几个依赖。

## 快速上手

`DataTable` 默认 `flex: 1`，父容器必须有可计算的高度；也可直接传入 `height` 或 `maxHeight`。

```tsx
import { View } from 'react-native';
import { DataTable, type TableColumn } from '@bestcoder/react-native-data-table';

interface Order {
  id: string;
  customer: string;
  amount: number;
  status: 'paid' | 'pending';
}

const rows: Order[] = [
  { id: 'SO-001', customer: 'Alice', amount: 1280, status: 'paid' },
  { id: 'SO-002', customer: 'Bob', amount: 860, status: 'pending' },
];

const columns: TableColumn<Order>[] = [
  { title: '订单号', dataIndex: 'id', width: 110, fixed: 'left' },
  { title: '客户', dataIndex: 'customer', minWidth: 120 },
  { title: '金额', dataIndex: 'amount', align: 'right', sorter: true },
  { title: '状态', dataIndex: 'status', minWidth: 100 },
];

export function OrderList() {
  return (
    <View style={{ flex: 1 }}>
      <DataTable
        data={rows}
        columns={columns}
        keyExtractor={(item) => item.id}
        striped
        highlightOnRowPress
      />
    </View>
  );
}
```

## 示例工程

`example/` 是 Expo SDK 57 演示工程，Metro 直接解析库源码，改库即时热更新：

```bash
cd example && npm install && npm run web   # 或 ios / android
```

七个页面：综合、压测（数千到数万行 × 20–40 列 + 固定列，右下角 JS 帧率）、分页、异步子表、展开动画、选择合并、主题边框。真机浏览器验证请用 `npm run web` 打印的局域网地址打开「压测」页。

## 核心用法

### 受控排序

组件只输出排序意图，**不会修改 `data`**。调用方根据 `currentSort` 排好序后再传回。

```tsx
const [sort, setSort] = useState<SortParams>();
const sortedRows = useMemo(() => sortRows(rows, sort), [rows, sort]);

<DataTable
  data={sortedRows}
  columns={columns}
  keyExtractor={(item) => item.id}
  currentSort={sort}
  onSort={setSort}
/>;
```

### 行选择

`rowSelection` 是受控配置，不传时不渲染选择列。

```tsx
const tableRef = useRef<DataTableHandle>(null);
const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

<DataTable
  ref={tableRef}
  data={rows}
  columns={columns}
  keyExtractor={(item) => item.id}
  rowSelection={{
    selectedRowKeys: selectedKeys,
    onChange: (keys) => setSelectedKeys(keys),
    getCheckboxProps: (record) => ({ disabled: record.status === 'paid' }),
    position: 'first',
  }}
/>;

tableRef.current?.selectAll();
tableRef.current?.clearSelection();
```

- 表头全选框作用于**当前页**的可选行；`selectAll()` / `clearSelection()` 作用于全部 `data`。
- `onChange` 返回的 `keys` 按 `data` 顺序排列；不在当前 `data` 中的已选 key 会追加在末尾原样保留，服务端分页时跨页勾选不会丢失（对应 `rows` 无法给出）。

### 分页

`pagination` 语义对齐 antd Table。不传 `total` 时为前端切片，组件从 `data` 中截取当前页；传 `total` 时为服务端分页，`data` 就是当前页数据。翻页会自动回到顶部。

```tsx
// 前端切片：传全量数据即可
<DataTable
  data={allRows}
  columns={columns}
  keyExtractor={(item) => item.id}
  pagination={{
    defaultPageSize: 20,
    pageSizeOptions: [10, 20, 50],
    showTotal: (total, [from, to]) => `${from}-${to} / 共 ${total} 条`,
  }}
/>

// 服务端分页：受控页码 + total
<DataTable
  data={pageRows}
  columns={columns}
  keyExtractor={(item) => item.id}
  pagination={{
    current: page,
    pageSize,
    total,
    onChange: (nextPage, nextSize) => load(nextPage, nextSize),
  }}
/>
```

分页器固定在表格底部、不随内容滚动，颜色取自主题；传 `render` 可完全自定义 UI，`hideOnSinglePage` 在只有一页时隐藏。

### 展开行

`custom` 是默认模式。展开内容占满当前视口宽度，不跟随主表横向滚动。

```tsx
<DataTable
  data={rows}
  columns={columns}
  keyExtractor={(item) => item.id}
  renderExpandedRow={(record) => (
    <View style={{ padding: 16 }}>
      <Text>订单：{record.id}</Text>
    </View>
  )}
/>
```

### 异步子表

`sub-table` 模式先通过 `onExpandFetch` 获取子数据，再由 `getSubTable` 返回子表规格。子表没有表头，但与父表共享横向滚动、固定列和最终列宽。

```tsx
<DataTable<Order, LineItem[]>
  data={rows}
  columns={columns}
  keyExtractor={(item) => item.id}
  expandedRowType="sub-table"
  onExpandFetch={(order) => fetchLineItems(order.id)}
  getSubTable={(_order, _index, items) => ({
    rows: items,
    columns: [
      { colIndex: 0, dataIndex: 'sku' },
      { colIndex: 1, dataIndex: 'name' },
      { colIndex: 2, dataIndex: 'quantity', align: 'right' },
    ],
  })}
/>
```

- `SubColumn.colIndex` 按父表**视觉列顺序**对齐，包含内部选择列和固定列归位后的顺序。
- `colSpan` 可横跨多个父列。
- Loading、Error 和 Empty 有默认面板，均可自定义。
- `subTableSyncScroll` 和 `subTableSyncFixedColumns` 默认都为 `true`。
- 不配置 `onExpandFetch` 时 `getSubTable` 的第三个参数为 `undefined`，可用于同步子表。

### 主题

`theme` 接受 `Partial<DataTableTheme>`，与内置主题合并，只需覆盖要修改的 token。

```tsx
<DataTable
  data={rows}
  columns={columns}
  keyExtractor={(item) => item.id}
  theme={{ primary: '#6D5EF7', primaryLight: '#EFEDFF', headerBg: '#F8F7FF' }}
/>
```

| Token           | 用途                                      |
| --------------- | ----------------------------------------- |
| `headerBg`      | 表头、展开区和斑马纹奇数行默认背景        |
| `rowBg`         | 数据行、Checkbox 和斑马纹偶数行默认背景   |
| `text`          | 主文字                                    |
| `textSecondary` | 次级文字、错误 / 空态、分页器说明文字     |
| `primary`       | Checkbox、排序激活态、Loading、分页当前页 |
| `primaryLight`  | 默认行按压高亮                            |
| `onPrimary`     | 主色上的对勾 / 半选标记 / 当前页码        |
| `line`          | 默认边框颜色                              |
| `disabled`      | Checkbox 和排序禁用 / 未激活态            |

也可导入 `DEFAULT_DATA_TABLE_THEME` 作为完整基线。

### 边框

```tsx
<DataTable
  data={rows}
  columns={columns}
  keyExtractor={(item) => item.id}
  border={{ horizontal: true, vertical: true, outer: true, color: '#D7D9E0', width: 1 }}
/>
```

- 省略 `border`：只开启默认横向分隔线。
- `false`：关闭全部边框。
- `true`：开启默认横向分隔线。
- 对象：通过 `horizontal`、`vertical`、`outer`、`color` 和 `width` 组合配置。

## 性能与架构

```text
DataTable（列装配 / 测量 / 选择 / 展开 / 分页 状态）
      │  Context
      ├── Web renderer：单个 overflow:auto 容器 + sticky 表头 / 固定列组 + 行窗口化
      └── Native renderer：横向 Animated.ScrollView（Reanimated）+ FlashList v2
```

- **Web**：整张表只有一个滚动容器，横纵两轴都交给浏览器合成器；表头 `position: sticky; top: 0`，每行的左 / 右固定列各合并为一个 sticky 组。纵向只做行窗口化：Fenwick 树维护行高前缀和，槽位复用（CSS `order`）避免频繁挂载，窗口变化按 `requestAnimationFrame` 合并，视口之上的行高回填会同步补偿滚动位置。滚动过程中不触发任何 React 状态更新。横向到边不回弹：容器 `overscroll-behavior: none`，起手阶段的边缘往外拖由守卫 `preventDefault`。
- **App**：外层唯一横向 `Animated.ScrollView` 把偏移写入 UI 线程的 shared value，固定列组与全宽面板按它做 `translateX` 跟随；纵向交给 FlashList v2（吸顶表头走 `stickyHeaderIndices`）。展开 / 折叠动画由 Reanimated 驱动高度与透明度。
- **自适应列宽**：未设 `width` 的列会把内容渲染到不可见的离屏车道读取真实宽度，分批（200 行）进行，测完再上屏；`remeasureKey` 变化时全量原地重测并整体替换列宽（可缩窄）。列很多或单元格很重时，给列设置 `width` 可跳过测量。
- **数据规模**：Web 端 DOM 量 = 可见行数 × 全部列数，设计目标为数千行 × 20–40 列；更多列请配合分页或减少列数。

## API

### `DataTableProps<T, D>`

| Prop                       | 类型                                                   | 默认值                          | 说明                                                |
| -------------------------- | ------------------------------------------------------ | ------------------------------- | --------------------------------------------------- |
| `data`                     | `T[]`                                                  | 必填                            | 数据源；服务端分页时为当前页                        |
| `columns`                  | `TableColumn<T>[]`                                     | 必填                            | 列配置                                              |
| `keyExtractor`             | `(item, index) => string`                              | 必填                            | 返回全局唯一且稳定的行 key                          |
| `remeasureKey`             | `string \| number`                                     | —                               | 变化时原地重新测量自适应列                          |
| `height`                   | `DimensionValue`                                       | —                               | 固定表格高度，优先于 `maxHeight`                    |
| `maxHeight`                | `DimensionValue`                                       | —                               | 父 flex 布局中的最大高度                            |
| `striped`                  | `boolean`                                              | `false`                         | 斑马纹                                              |
| `stripeColors`             | `[string, string]`                                     | `[theme.rowBg, theme.headerBg]` | 偶数 / 奇数行背景                                   |
| `highlightOnRowPress`      | `boolean`                                              | `false`                         | 按下行时高亮                                        |
| `highlightColor`           | `string`                                               | `theme.primaryLight`            | 行按压高亮色                                        |
| `onRowPress`               | `(record, index) => void`                              | —                               | 行点击回调；与展开行共存时先回调再切换展开          |
| `rowSelection`             | `RowSelectionConfig<T>`                                | —                               | 受控行选择；开关或切换合并宿主列时自动原地重测列宽  |
| `stickyHeader`             | `boolean`                                              | `true`                          | 表头吸顶                                            |
| `ref`                      | `Ref<DataTableHandle>`                                 | —                               | 命令式句柄                                          |
| `onSort`                   | `(params: SortParams) => void`                         | —                               | 排序变化回调                                        |
| `currentSort`              | `SortParams`                                           | —                               | 当前受控排序状态                                    |
| `renderSortIcon`           | `(order) => ReactNode`                                 | —                               | 全局自定义排序图标，三态宽度应一致                  |
| `pagination`               | `PaginationConfig \| false`                            | —                               | 分页；省略或 `false` 全量渲染                       |
| `ListHeaderComponent`      | `ComponentType \| ReactElement \| null`                | —                               | 只跟随纵向滚动的页面级头部                          |
| `ListFooterComponent`      | `ComponentType \| ReactElement \| null`                | —                               | 只跟随纵向滚动的页面级尾部                          |
| `ListEmptyComponent`       | `ComponentType \| ReactElement \| null`                | —                               | 当前页无数据时渲染                                  |
| `expandedRowType`          | `'custom' \| 'sub-table'`                              | `'custom'`                      | 展开行模式                                          |
| `expandedRowStyle`         | `StyleProp<ViewStyle>`                                 | —                               | 展开区容器样式                                      |
| `renderExpandedRow`        | `(record, index, columnWidths, subData?) => ReactNode` | —                               | 自定义展开内容                                      |
| `onExpandFetch`            | `(record, index) => Promise<D>`                        | —                               | 展开时异步取数，按行 key 缓存                       |
| `getSubTable`              | `(record, index, subData) => SubTableSpec`             | —                               | 子数据转换为子表规格                                |
| `isExpandedDataEmpty`      | `(subData) => boolean`                                 | 内置判空                        | 自定义子数据判空（仅配置了 `onExpandFetch` 时生效） |
| `renderExpandedLoading`    | `(columnWidths) => ReactNode`                          | 内置 Loading                    | 自定义加载面板                                      |
| `renderExpandedError`      | `(error, retry, columnWidths) => ReactNode`            | 内置可重试错误面板              | 自定义错误面板                                      |
| `renderExpandedEmpty`      | `(columnWidths) => ReactNode`                          | 内置空面板                      | 自定义空数据面板                                    |
| `subTableSyncScroll`       | `boolean`                                              | `true`                          | 子表与父表横向滚动联动                              |
| `subTableSyncFixedColumns` | `boolean`                                              | `true`                          | 子表同步父表固定列                                  |
| `expandAnimationDuration`  | `number`                                               | `200`                           | 展开 / 折叠过渡时长（ms），`0` 关闭动画             |
| `style`                    | `StyleProp<ViewStyle>`                                 | —                               | 最外层容器样式                                      |
| `headerStyle`              | `StyleProp<ViewStyle>`                                 | —                               | 表头行样式（背景色会同步到固定表头格）              |
| `headerTextStyle`          | `StyleProp<TextStyle>`                                 | —                               | 全局表头文字样式                                    |
| `rowStyle`                 | `StyleProp<ViewStyle>`                                 | —                               | 数据行样式（背景色会同步到固定列组）                |
| `cellStyle`                | `StyleProp<ViewStyle>`                                 | —                               | 全局单元格基础样式                                  |
| `cellTextStyle`            | `StyleProp<TextStyle>`                                 | —                               | 默认单元格文字样式                                  |
| `border`                   | `boolean \| DataTableBorder`                           | 横向分隔线                      | 边框配置                                            |
| `theme`                    | `Partial<DataTableTheme>`                              | 内置主题                        | 覆盖主题 token                                      |

`T` 是父行数据类型，`D` 是 `onExpandFetch` 返回的子数据类型，默认为 `unknown`。

### `TableColumn<T>`

| 字段              | 类型                                      | 说明                             |
| ----------------- | ----------------------------------------- | -------------------------------- |
| `title`           | `string`                                  | 默认表头标题                     |
| `dataIndex`       | `keyof T \| string`                       | 无 `render` 时用于读取单元格值   |
| `width`           | `number`                                  | 固定列宽，跳过内容测量和弹性分配 |
| `minWidth`        | `number`                                  | 自适应列的最小宽度               |
| `align`           | `'left' \| 'center' \| 'right'`           | 单元格和表头对齐，默认 `left`    |
| `fixed`           | `'left' \| 'right'`                       | 左 / 右固定列                    |
| `sorter`          | `boolean`                                 | 启用表头排序交互                 |
| `cellStyle`       | `StyleProp<ViewStyle>`                    | 列样式，同时影响表头和数据单元格 |
| `renderCellStyle` | `(record, index) => StyleProp<ViewStyle>` | 数据单元格动态样式，优先级最高   |
| `render`          | `(record, index) => ReactNode`            | 自定义数据单元格                 |
| `renderHeader`    | `() => ReactNode`                         | 自定义表头内容，优先于 `title`   |
| `headerCellStyle` | `StyleProp<ViewStyle>`                    | 仅表头单元格样式                 |
| `headerTextStyle` | `StyleProp<TextStyle>`                    | 仅默认表头文字样式               |

样式优先级：

- 数据单元格：内置基础样式 → 全局 `cellStyle` → 列 `cellStyle` → `renderCellStyle`。
- 表头单元格：内置基础样式 → 全局 `cellStyle` → 列 `cellStyle` → `headerCellStyle`。
- 表头文字：内置文字样式 → 全局 `headerTextStyle` → 列 `headerTextStyle`。

### `RowSelectionConfig<T>`

| 字段                   | 类型                                                  | 默认值        | 说明                                                    |
| ---------------------- | ----------------------------------------------------- | ------------- | ------------------------------------------------------- |
| `selectedRowKeys`      | `string[]`                                            | 必填          | 当前选中 key                                            |
| `onChange`             | `(keys, rows) => void`                                | 必填          | 按 `data` 顺序返回；不在 `data` 中的已选 key 保留在末尾 |
| `getCheckboxProps`     | `(record) => { disabled?: boolean }`                  | —             | 按行禁用选择                                            |
| `position`             | `'first' \| 'last'`                                   | `'first'`     | 独立选择列位置，自动归入对应固定列组                    |
| `renderCheckbox`       | `(selected, record) => ReactNode`                     | 内置 Checkbox | 自定义行选择框内容                                      |
| `renderHeaderCheckbox` | `({ checked, indeterminate, disabled }) => ReactNode` | 内置 Checkbox | 自定义全选 / 半选内容                                   |
| `mergeIntoDataIndex`   | `string`                                              | —             | 将选择框合并进指定 `dataIndex` 列                       |
| `checkboxAlign`        | `'top' \| 'center' \| 'bottom'`                       | `'center'`    | 合并模式的垂直对齐                                      |

### `PaginationConfig`

| 字段               | 类型                                          | 默认值          | 说明                                              |
| ------------------ | --------------------------------------------- | --------------- | ------------------------------------------------- |
| `current`          | `number`                                      | —               | 受控当前页（1 起始）                              |
| `defaultCurrent`   | `number`                                      | `1`             | 非受控初始页                                      |
| `pageSize`         | `number`                                      | —               | 受控每页条数                                      |
| `defaultPageSize`  | `number`                                      | `20`            | 非受控初始每页条数                                |
| `total`            | `number`                                      | —               | 传入即服务端分页；省略时按 `data.length` 前端切片 |
| `pageSizeOptions`  | `number[]`                                    | —               | 提供多个选项时显示每页条数切换                    |
| `onChange`         | `(page, pageSize) => void`                    | —               | 页码或每页条数变化                                |
| `hideOnSinglePage` | `boolean`                                     | `false`         | 只有一页时隐藏分页器                              |
| `showTotal`        | `(total, [from, to]) => ReactNode`            | —               | 总数文案                                          |
| `pageSizeLabel`    | `(size) => string`                            | `${size} 条/页` | 每页条数选项文案                                  |
| `style`            | `StyleProp<ViewStyle>`                        | —               | 分页器容器样式                                    |
| `render`           | `(props: PaginationRenderProps) => ReactNode` | —               | 完全自定义分页器                                  |

`PaginationRenderProps` 包含 `current`、`pageSize`、`total`、`pageCount`、`range`、`pageSizeOptions` 与 `onChange(page, pageSize)`。

### `SubColumn<S>` 与 `SubTableSpec<S>`

`SubColumn<S>`：

| 字段              | 类型                                   | 说明                       |
| ----------------- | -------------------------------------- | -------------------------- |
| `colIndex`        | `number`                               | 对齐父表视觉列顺序的下标   |
| `colSpan`         | `number`                               | 横跨父列数，默认 `1`       |
| `dataIndex`       | `keyof S \| string`                    | 无 `render` 时读取子行字段 |
| `align`           | `'left' \| 'center' \| 'right'`        | 默认继承对应父列           |
| `cellStyle`       | `StyleProp<ViewStyle>`                 | 子列基础样式               |
| `renderCellStyle` | `(row, index) => StyleProp<ViewStyle>` | 子单元格动态样式           |
| `render`          | `(row, index) => ReactNode`            | 自定义子单元格             |

`SubTableSpec<S>`：

| 字段            | 类型                   | 说明                 |
| --------------- | ---------------------- | -------------------- |
| `rows`          | `S[]`                  | 子表行数据           |
| `columns`       | `SubColumn<S>[]`       | 子列配置             |
| `rowStyle`      | `StyleProp<ViewStyle>` | 子表行样式           |
| `cellStyle`     | `StyleProp<ViewStyle>` | 全局子单元格样式     |
| `cellTextStyle` | `StyleProp<TextStyle>` | 默认子单元格文字样式 |

### `DataTableBorder`

| 字段         | 类型      | 默认值                     | 说明       |
| ------------ | --------- | -------------------------- | ---------- |
| `color`      | `string`  | `theme.line`               | 边框颜色   |
| `width`      | `number`  | `StyleSheet.hairlineWidth` | 边框宽度   |
| `horizontal` | `boolean` | `true`                     | 行分隔线   |
| `vertical`   | `boolean` | `false`                    | 列分隔线   |
| `outer`      | `boolean` | `false`                    | 表格外边框 |

### 其他公开类型

`DataTableHandle`：

| 方法                              | 说明                                           |
| --------------------------------- | ---------------------------------------------- |
| `selectAll()`                     | 全选所有未禁用行；已选中的禁用行保持不变       |
| `clearSelection()`                | 清空可选行；禁用行的已选状态保留               |
| `scrollToTop(animated?)`          | 纵向滚动回顶部                                 |
| `scrollToIndex(index, animated?)` | 纵向滚动到指定数据行；下标基于当前页已上屏数据 |
| `scrollToEnd(animated?)`          | 纵向滚动到底部                                 |
| `scrollToLeft()`                  | 横向滚动归零                                   |

`SortParams`：`{ dataIndex: string; order: 'ascend' | 'descend' | null }`。

## 公开导出

```ts
export { DataTable, DEFAULT_DATA_TABLE_THEME };
export type {
  CheckboxAlign,
  ColumnAlign,
  DataTableBorder,
  DataTableHandle,
  DataTableProps,
  DataTableTheme,
  FixedSide,
  PaginationConfig,
  PaginationRenderProps,
  RowSelectionConfig,
  SortOrder,
  SortParams,
  SubColumn,
  SubTableSpec,
  TableColumn,
};
```

## 使用注意事项

- `keyExtractor` 必须返回全局唯一、稳定的字符串，不要使用可变的数组下标。
- 未传 `height` / `maxHeight` 时，父容器必须有明确高度。
- 排序、行选择、受控分页均为受控能力，组件不会自动排序 `data` 或持久化状态。
- 自定义 `render`、`renderHeader` 和 Checkbox 的各个状态应保持稳定尺寸，避免列宽抖动。
- 自适应列会真实挂载内容进行离屏测量；高成本自定义单元格建议设置明确 `width`。
- 子表的 `colIndex` 是父表最终视觉列顺序，不一定等于原始 `columns` 下标。
- Web 端固定列与吸顶表头依赖 CSS `position: sticky`。滚动容器设置了 `overscroll-behavior: none` 并在起手阶段拦截「已在边缘还往外拖」的手势，横向到边不回弹、也不会把滚动链给页面；纵向仍是原生滚动。iOS 上惯性滑动撞边时的回弹取决于系统对 `overscroll-behavior` 的支持，属已知限制。
- 页面自身的回弹只能由宿主页面关掉：请在全局样式加 `html, body { overscroll-behavior: none; }`（Expo 项目用 `public/index.html` 覆盖默认模板，见 example）。
- 需要下拉刷新或上拉加载时，请在表格外部实现；1.0.6 起组件只提供分页。

## 从 1.0.5 迁移

1. 安装新增的 peer 依赖 `react-native-reanimated` 与 `react-native-worklets`，并确保项目运行在新架构上（React Native `>=0.81`）。
2. 移除 `refreshing`、`onRefresh`、`onEndReached`、`onEndReachedThreshold`，按需改用 `pagination`。
3. 其余 props、类型与命令式句柄签名不变。

## License

MIT © bestcoder。标准许可证文本已包含在 npm 包的 `LICENSE` 文件中；版本变化参见 [CHANGELOG.md](./CHANGELOG.md)。
