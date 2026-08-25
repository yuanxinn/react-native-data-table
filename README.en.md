# @bestcoder/react-native-data-table

[简体中文](./README.md) | English

[![npm version](https://img.shields.io/npm/v/%40bestcoder%2Freact-native-data-table.svg)](https://www.npmjs.com/package/@bestcoder/react-native-data-table)
[![license](https://img.shields.io/npm/l/%40bestcoder%2Freact-native-data-table.svg)](https://www.npmjs.com/package/@bestcoder/react-native-data-table)
[![npm downloads](https://img.shields.io/npm/dm/%40bestcoder%2Freact-native-data-table.svg)](https://www.npmjs.com/package/@bestcoder/react-native-data-table)

A high-performance data table for React Native, Expo and React Native Web. Horizontal and vertical scrolling, fixed columns, content-measured column widths, row selection, controlled sorting, pagination, expandable rows, async sub-tables, themes and borders — with one code path that behaves the same on iOS, Android and mobile browsers.

## Features

- **Native**: vertical virtualization by FlashList v2; horizontal scrolling and fixed-column tracking are driven by Reanimated on the UI thread.
- **Web**: a single native scroll container, sticky header and sticky fixed-column groups, in-house row virtualization. Nothing on the scroll path touches React state, so horizontal swipes on real phones stay at 60 fps and stop hard at the edges.
- `fixed: 'left' | 'right'` columns pinned as one group per side; the number of fixed columns does not add cost.
- Column widths measured off-screen from real content, with `minWidth`, fixed widths and in-place re-measurement through `remeasureKey`.
- Controlled row selection with select-all / indeterminate, disabled rows, custom checkboxes and merging the checkbox into a data column.
- Controlled tri-state sorting: `null → ascend → descend → null`.
- Pagination: client-side slicing or server-side paging with a built-in, themeable pager that can be fully replaced.
- Custom expanded panels or async sub-tables; expand / collapse transitions play on the UI thread.
- Theme tokens, stripes, press highlight, cell styles and grid borders.
- TypeScript declarations, ESM + CommonJS builds.

## Compatibility

| Environment               | Supported range                            |
| ------------------------- | ------------------------------------------ |
| Expo                      | SDK 54+ (the example targets SDK 57)       |
| React Native              | `>=0.81.0`, New Architecture (Fabric) only |
| React                     | `>=19.0.0 <20`                             |
| `@shopify/flash-list`     | `>=2.2.1 <3`                               |
| `react-native-reanimated` | `>=4.1.0 <5`                               |
| `react-native-worklets`   | `>=0.5.0`                                  |
| Node.js                   | `>=22.13.0`                                |
| Platforms                 | iOS / Android / Web                        |

Web targets iOS Safari, Android Chrome and embedded WebViews (WeChat, WeCom, DingTalk); desktop browsers work as well. The host project must have React Native Web configured (Expo projects do by default).

## Installation

### Expo

```bash
npx expo install @shopify/flash-list react-native-reanimated react-native-worklets
npm install @bestcoder/react-native-data-table
```

`babel-preset-expo` wires up the worklets plugin automatically.

### React Native (bare)

```bash
npm install @bestcoder/react-native-data-table @shopify/flash-list react-native-reanimated react-native-worklets
```

Follow the [Reanimated installation guide](https://docs.swmansion.com/react-native-reanimated/docs/fundamentals/getting-started) to configure the Babel plugin and rebuild the native projects. This package has no native code of its own; native requirements come entirely from these dependencies.

## Quick start

`DataTable` defaults to `flex: 1`, so the parent must have a computable height; alternatively pass `height` or `maxHeight`.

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
  { title: 'Order', dataIndex: 'id', width: 110, fixed: 'left' },
  { title: 'Customer', dataIndex: 'customer', minWidth: 120 },
  { title: 'Amount', dataIndex: 'amount', align: 'right', sorter: true },
  { title: 'Status', dataIndex: 'status', minWidth: 100 },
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

## Example app

`example/` is an Expo SDK 57 project whose Metro config resolves the library straight from `src/`, so library edits hot-reload:

```bash
cd example && npm install && npm run web   # or ios / android
```

Seven pages: overview, stress test (thousands to tens of thousands of rows × 20–40 columns with fixed columns and a JS fps badge), pagination, async sub-table, expand animation, merged selection, theme & borders. For real-device browser checks open the LAN URL printed by `npm run web` and use the stress page.

## Core usage

### Controlled sorting

The table only reports the sort intent and **never mutates `data`**. Sort the rows yourself according to `currentSort` and pass them back.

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

### Row selection

`rowSelection` is a controlled config; without it no selection column is rendered.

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

- The header checkbox toggles the selectable rows of the **current page**; `selectAll()` / `clearSelection()` operate on all of `data`.
- `onChange` returns `keys` in `data` order. Selected keys that are not part of the current `data` are appended and preserved, so selections survive server-side paging (their `rows` cannot be provided).

### Pagination

`pagination` follows antd Table semantics. Without `total` the table slices `data` itself (client-side); with `total` it treats `data` as the current page (server-side). Changing the page scrolls back to the top.

```tsx
// Client-side: pass the full data set
<DataTable
  data={allRows}
  columns={columns}
  keyExtractor={(item) => item.id}
  pagination={{
    defaultPageSize: 20,
    pageSizeOptions: [10, 20, 50],
    showTotal: (total, [from, to]) => `${from}-${to} of ${total}`,
  }}
/>

// Server-side: controlled page + total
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

The pager sits below the scroll area, uses the theme colours, can be replaced entirely through `render`, and hides itself with `hideOnSinglePage`.

### Expandable rows

`custom` is the default mode. The expanded content spans the viewport width and does not scroll horizontally with the table.

```tsx
<DataTable
  data={rows}
  columns={columns}
  keyExtractor={(item) => item.id}
  renderExpandedRow={(record) => (
    <View style={{ padding: 16 }}>
      <Text>Order: {record.id}</Text>
    </View>
  )}
/>
```

### Async sub-tables

In `sub-table` mode the table first fetches child data through `onExpandFetch`, then `getSubTable` turns it into a sub-table spec. Sub-tables have no header but share horizontal scrolling, fixed columns and the final column widths with the parent.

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

- `SubColumn.colIndex` refers to the parent's **visual column order**, including the injected selection column and re-ordered fixed columns.
- `colSpan` spans several parent columns.
- Loading, error and empty panels have defaults and can be customised.
- `subTableSyncScroll` and `subTableSyncFixedColumns` default to `true`.
- Without `onExpandFetch`, `getSubTable` receives `undefined` as its third argument — useful for synchronous sub-tables.

### Theme

`theme` accepts `Partial<DataTableTheme>` merged over the built-in theme; override only the tokens you need.

```tsx
<DataTable
  data={rows}
  columns={columns}
  keyExtractor={(item) => item.id}
  theme={{ primary: '#6D5EF7', primaryLight: '#EFEDFF', headerBg: '#F8F7FF' }}
/>
```

| Token           | Used for                                             |
| --------------- | ---------------------------------------------------- |
| `headerBg`      | Header, expanded area and odd stripe background      |
| `rowBg`         | Rows, checkbox and even stripe background            |
| `text`          | Primary text                                         |
| `textSecondary` | Secondary text, error / empty panels, pager captions |
| `primary`       | Checkbox, active sort, loading spinner, current page |
| `primaryLight`  | Default press highlight                              |
| `onPrimary`     | Check mark / indeterminate bar / current page number |
| `line`          | Default border colour                                |
| `disabled`      | Disabled / inactive checkbox and sort states         |

`DEFAULT_DATA_TABLE_THEME` is exported as the full baseline.

### Borders

```tsx
<DataTable
  data={rows}
  columns={columns}
  keyExtractor={(item) => item.id}
  border={{ horizontal: true, vertical: true, outer: true, color: '#D7D9E0', width: 1 }}
/>
```

- Omitted: only the default row separators.
- `false`: no borders at all.
- `true`: the default row separators.
- Object: combine `horizontal`, `vertical`, `outer`, `color` and `width`.

## Performance and architecture

```text
DataTable (columns / measurement / selection / expansion / pagination state)
      │  Context
      ├── Web renderer: one overflow:auto container + sticky header / fixed groups + row windowing
      └── Native renderer: horizontal Animated.ScrollView (Reanimated) + FlashList v2
```

- **Web**: the whole table is one scroll container and both axes are handled by the browser compositor. The header is `position: sticky; top: 0`; each row's left / right fixed cells are merged into one sticky group per side. Vertically only rows are windowed: a Fenwick tree keeps prefix sums of row heights, slots are recycled through CSS `order` so windows shift without mounting, window updates are batched per `requestAnimationFrame`, and re-measured rows above the viewport compensate the scroll position synchronously. No React state is updated while scrolling. Horizontal scrolling stops hard at the edges: the container uses `overscroll-behavior: none` and a guard `preventDefault`s outward drags that start at an edge.
- **Native**: a single outer horizontal `Animated.ScrollView` writes its offset into a UI-thread shared value; fixed-column groups and full-width panels follow it with `translateX`. FlashList v2 owns vertical scrolling (`stickyHeaderIndices` for the header). Expand / collapse height and opacity are animated by Reanimated.
- **Column widths**: columns without `width` render their content into an invisible off-screen lane in batches of 200 rows and go on screen once measured; a `remeasureKey` change re-measures everything in place and replaces the widths (they may shrink). Set an explicit `width` on heavy custom cells to skip measurement.
- **Scale**: on web the DOM size is visible rows × all columns; the design target is thousands of rows × 20–40 columns. For more columns combine pagination or reduce the column count.

## API

### `DataTableProps<T, D>`

| Prop                       | Type                                                   | Default                         | Description                                                        |
| -------------------------- | ------------------------------------------------------ | ------------------------------- | ------------------------------------------------------------------ |
| `data`                     | `T[]`                                                  | required                        | Data source; the current page in server-side pagination            |
| `columns`                  | `TableColumn<T>[]`                                     | required                        | Column config                                                      |
| `keyExtractor`             | `(item, index) => string`                              | required                        | Globally unique, stable row key                                    |
| `remeasureKey`             | `string \| number`                                     | —                               | Re-measures adaptive columns in place when it changes              |
| `height`                   | `DimensionValue`                                       | —                               | Fixed table height, takes precedence over `maxHeight`              |
| `maxHeight`                | `DimensionValue`                                       | —                               | Maximum height inside a flex parent                                |
| `striped`                  | `boolean`                                              | `false`                         | Zebra stripes                                                      |
| `stripeColors`             | `[string, string]`                                     | `[theme.rowBg, theme.headerBg]` | Even / odd row backgrounds                                         |
| `highlightOnRowPress`      | `boolean`                                              | `false`                         | Highlight the pressed row                                          |
| `highlightColor`           | `string`                                               | `theme.primaryLight`            | Press highlight colour                                             |
| `onRowPress`               | `(record, index) => void`                              | —                               | Row press callback; fires before the expansion toggles             |
| `rowSelection`             | `RowSelectionConfig<T>`                                | —                               | Controlled selection; toggling it re-measures columns in place     |
| `stickyHeader`             | `boolean`                                              | `true`                          | Sticky header                                                      |
| `ref`                      | `Ref<DataTableHandle>`                                 | —                               | Imperative handle                                                  |
| `onSort`                   | `(params: SortParams) => void`                         | —                               | Sort change callback                                               |
| `currentSort`              | `SortParams`                                           | —                               | Controlled sort state                                              |
| `renderSortIcon`           | `(order) => ReactNode`                                 | —                               | Custom sort icon; keep all three states the same width             |
| `pagination`               | `PaginationConfig \| false`                            | —                               | Pagination; omitted or `false` renders everything                  |
| `ListHeaderComponent`      | `ComponentType \| ReactElement \| null`                | —                               | Page-level header that only scrolls vertically                     |
| `ListFooterComponent`      | `ComponentType \| ReactElement \| null`                | —                               | Page-level footer that only scrolls vertically                     |
| `ListEmptyComponent`       | `ComponentType \| ReactElement \| null`                | —                               | Rendered when the current page has no rows                         |
| `expandedRowType`          | `'custom' \| 'sub-table'`                              | `'custom'`                      | Expansion mode                                                     |
| `expandedRowStyle`         | `StyleProp<ViewStyle>`                                 | —                               | Expanded area container style                                      |
| `renderExpandedRow`        | `(record, index, columnWidths, subData?) => ReactNode` | —                               | Custom expanded content                                            |
| `onExpandFetch`            | `(record, index) => Promise<D>`                        | —                               | Fetch on expand, cached per row key                                |
| `getSubTable`              | `(record, index, subData) => SubTableSpec`             | —                               | Turns child data into a sub-table spec                             |
| `isExpandedDataEmpty`      | `(subData) => boolean`                                 | built-in check                  | Custom emptiness check (only with `onExpandFetch`)                 |
| `renderExpandedLoading`    | `(columnWidths) => ReactNode`                          | built-in spinner                | Custom loading panel                                               |
| `renderExpandedError`      | `(error, retry, columnWidths) => ReactNode`            | built-in retry panel            | Custom error panel                                                 |
| `renderExpandedEmpty`      | `(columnWidths) => ReactNode`                          | built-in empty panel            | Custom empty panel                                                 |
| `subTableSyncScroll`       | `boolean`                                              | `true`                          | Sub-table scrolls horizontally with the parent                     |
| `subTableSyncFixedColumns` | `boolean`                                              | `true`                          | Sub-table mirrors the parent's fixed columns                       |
| `expandAnimationDuration`  | `number`                                               | `200`                           | Expand / collapse duration in ms, `0` disables the animation       |
| `style`                    | `StyleProp<ViewStyle>`                                 | —                               | Outer container style                                              |
| `headerStyle`              | `StyleProp<ViewStyle>`                                 | —                               | Header row style (its background is applied to fixed header cells) |
| `headerTextStyle`          | `StyleProp<TextStyle>`                                 | —                               | Global header text style                                           |
| `rowStyle`                 | `StyleProp<ViewStyle>`                                 | —                               | Row style (its background is applied to fixed groups)              |
| `cellStyle`                | `StyleProp<ViewStyle>`                                 | —                               | Global base cell style                                             |
| `cellTextStyle`            | `StyleProp<TextStyle>`                                 | —                               | Default cell text style                                            |
| `border`                   | `boolean \| DataTableBorder`                           | row separators                  | Border config                                                      |
| `theme`                    | `Partial<DataTableTheme>`                              | built-in theme                  | Theme token overrides                                              |

`T` is the row type and `D` the type returned by `onExpandFetch` (defaults to `unknown`).

### `TableColumn<T>`

| Field             | Type                                      | Description                                          |
| ----------------- | ----------------------------------------- | ---------------------------------------------------- |
| `title`           | `string`                                  | Default header title                                 |
| `dataIndex`       | `keyof T \| string`                       | Field read when `render` is absent                   |
| `width`           | `number`                                  | Fixed width; skips measurement and flex distribution |
| `minWidth`        | `number`                                  | Minimum width of an adaptive column                  |
| `align`           | `'left' \| 'center' \| 'right'`           | Cell and header alignment, default `left`            |
| `fixed`           | `'left' \| 'right'`                       | Pinned column                                        |
| `sorter`          | `boolean`                                 | Enables header sorting                               |
| `cellStyle`       | `StyleProp<ViewStyle>`                    | Column style for header and body cells               |
| `renderCellStyle` | `(record, index) => StyleProp<ViewStyle>` | Dynamic body cell style, highest priority            |
| `render`          | `(record, index) => ReactNode`            | Custom body cell                                     |
| `renderHeader`    | `() => ReactNode`                         | Custom header content, takes precedence over `title` |
| `headerCellStyle` | `StyleProp<ViewStyle>`                    | Header-only cell style                               |
| `headerTextStyle` | `StyleProp<TextStyle>`                    | Header-only default text style                       |

Style precedence:

- Body cells: base style → global `cellStyle` → column `cellStyle` → `renderCellStyle`.
- Header cells: base style → global `cellStyle` → column `cellStyle` → `headerCellStyle`.
- Header text: base text style → global `headerTextStyle` → column `headerTextStyle`.

### `RowSelectionConfig<T>`

| Field                  | Type                                                  | Default           | Description                                                             |
| ---------------------- | ----------------------------------------------------- | ----------------- | ----------------------------------------------------------------------- |
| `selectedRowKeys`      | `string[]`                                            | required          | Selected keys                                                           |
| `onChange`             | `(keys, rows) => void`                                | required          | Keys in `data` order; keys missing from `data` are preserved at the end |
| `getCheckboxProps`     | `(record) => { disabled?: boolean }`                  | —                 | Disable selection per row                                               |
| `position`             | `'first' \| 'last'`                                   | `'first'`         | Position of the selection column, joins the matching fixed group        |
| `renderCheckbox`       | `(selected, record) => ReactNode`                     | built-in checkbox | Custom row checkbox                                                     |
| `renderHeaderCheckbox` | `({ checked, indeterminate, disabled }) => ReactNode` | built-in checkbox | Custom select-all checkbox                                              |
| `mergeIntoDataIndex`   | `string`                                              | —                 | Merge the checkbox into the given `dataIndex` column                    |
| `checkboxAlign`        | `'top' \| 'center' \| 'bottom'`                       | `'center'`        | Vertical alignment in merge mode                                        |

### `PaginationConfig`

| Field              | Type                                          | Default         | Description                                                   |
| ------------------ | --------------------------------------------- | --------------- | ------------------------------------------------------------- |
| `current`          | `number`                                      | —               | Controlled current page (1-based)                             |
| `defaultCurrent`   | `number`                                      | `1`             | Initial page when uncontrolled                                |
| `pageSize`         | `number`                                      | —               | Controlled page size                                          |
| `defaultPageSize`  | `number`                                      | `20`            | Initial page size when uncontrolled                           |
| `total`            | `number`                                      | —               | Enables server-side mode; omitted means slicing `data`        |
| `pageSizeOptions`  | `number[]`                                    | —               | Shows a page-size switcher when more than one option is given |
| `onChange`         | `(page, pageSize) => void`                    | —               | Page or page-size change                                      |
| `hideOnSinglePage` | `boolean`                                     | `false`         | Hide the pager when there is a single page                    |
| `showTotal`        | `(total, [from, to]) => ReactNode`            | —               | Total caption                                                 |
| `pageSizeLabel`    | `(size) => string`                            | `${size} 条/页` | Label of page-size options                                    |
| `style`            | `StyleProp<ViewStyle>`                        | —               | Pager container style                                         |
| `render`           | `(props: PaginationRenderProps) => ReactNode` | —               | Replace the pager UI entirely                                 |

`PaginationRenderProps` contains `current`, `pageSize`, `total`, `pageCount`, `range`, `pageSizeOptions` and `onChange(page, pageSize)`.

### `SubColumn<S>` and `SubTableSpec<S>`

`SubColumn<S>`:

| Field             | Type                                   | Description                                   |
| ----------------- | -------------------------------------- | --------------------------------------------- |
| `colIndex`        | `number`                               | Index in the parent's visual column order     |
| `colSpan`         | `number`                               | Number of parent columns to span, default `1` |
| `dataIndex`       | `keyof S \| string`                    | Field read when `render` is absent            |
| `align`           | `'left' \| 'center' \| 'right'`        | Defaults to the parent column's alignment     |
| `cellStyle`       | `StyleProp<ViewStyle>`                 | Base sub-cell style                           |
| `renderCellStyle` | `(row, index) => StyleProp<ViewStyle>` | Dynamic sub-cell style                        |
| `render`          | `(row, index) => ReactNode`            | Custom sub-cell                               |

`SubTableSpec<S>`:

| Field           | Type                   | Description                 |
| --------------- | ---------------------- | --------------------------- |
| `rows`          | `S[]`                  | Sub-table rows              |
| `columns`       | `SubColumn<S>[]`       | Sub-column config           |
| `rowStyle`      | `StyleProp<ViewStyle>` | Sub-table row style         |
| `cellStyle`     | `StyleProp<ViewStyle>` | Global sub-cell style       |
| `cellTextStyle` | `StyleProp<TextStyle>` | Default sub-cell text style |

### `DataTableBorder`

| Field        | Type      | Default                    | Description       |
| ------------ | --------- | -------------------------- | ----------------- |
| `color`      | `string`  | `theme.line`               | Border colour     |
| `width`      | `number`  | `StyleSheet.hairlineWidth` | Border width      |
| `horizontal` | `boolean` | `true`                     | Row separators    |
| `vertical`   | `boolean` | `false`                    | Column separators |
| `outer`      | `boolean` | `false`                    | Outer frame       |

### Other public types

`DataTableHandle`:

| Method                            | Description                                                         |
| --------------------------------- | ------------------------------------------------------------------- |
| `selectAll()`                     | Select every enabled row; selected disabled rows stay as they are   |
| `clearSelection()`                | Clear enabled rows; selected disabled rows are kept                 |
| `scrollToTop(animated?)`          | Scroll to the top                                                   |
| `scrollToIndex(index, animated?)` | Scroll to a row; the index refers to the rows on screen of the page |
| `scrollToEnd(animated?)`          | Scroll to the bottom                                                |
| `scrollToLeft()`                  | Reset the horizontal offset                                         |

`SortParams`: `{ dataIndex: string; order: 'ascend' | 'descend' | null }`.

## Public exports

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

## Notes

- `keyExtractor` must return a globally unique, stable string; never use a mutable array index.
- Without `height` / `maxHeight` the parent needs an explicit height.
- Sorting, selection and controlled pagination are controlled features; the table never sorts `data` or persists state on its own.
- Keep custom `render`, `renderHeader` and checkbox states at a stable size to avoid width jitter.
- Adaptive columns mount their content off-screen for measurement; give heavy custom cells an explicit `width`.
- A sub-column's `colIndex` refers to the final visual order, which may differ from the original `columns` index.
- On web, fixed columns and the sticky header rely on CSS `position: sticky`. The scroll container sets `overscroll-behavior: none` and intercepts gestures that start at a horizontal edge and drag outwards, so horizontal scrolling stops hard at the edges and never chains to the page; vertical scrolling stays native. Whether a fling that hits the edge still bounces on iOS depends on the system's `overscroll-behavior` support — a known limitation.
- The page's own bounce can only be disabled by the host page: add `html, body { overscroll-behavior: none; }` to your global styles (Expo projects override the default template with `public/index.html`, see the example).
- Pull-to-refresh and infinite loading are intentionally out of scope since 1.0.6 — implement them outside the table if needed.

## Migrating from 1.0.5

1. Install the new peer dependencies `react-native-reanimated` and `react-native-worklets`, and make sure the app runs on the New Architecture (React Native `>=0.81`).
2. Remove `refreshing`, `onRefresh`, `onEndReached` and `onEndReachedThreshold`; use `pagination` where appropriate.
3. Every other prop, type and imperative method keeps its signature.

## License

MIT © bestcoder. The full license text ships in the npm package as `LICENSE`; see [CHANGELOG.md](./CHANGELOG.md) for release notes.
