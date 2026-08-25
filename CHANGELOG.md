# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 1.0.6 - Unreleased

### Migration from 1.0.5

- Install the new peer dependencies: `react-native-reanimated` (>= 4.1) and
  `react-native-worklets` (>= 0.5). Expo SDK 54+ ships both; bare projects follow the
  Reanimated installation guide. The New Architecture is required (Reanimated 4 only
  supports Fabric), so the `react-native` peer range is now `>= 0.81`.
- `refreshing`, `onRefresh`, `onEndReached` and `onEndReachedThreshold` were removed.
  Use `pagination` instead, or render your own refresh / load-more controls outside
  the table.
- Everything else in the public API is unchanged: `columns`, `rowSelection`, sorting,
  expandable rows, async sub-tables, theme, border, and the imperative handle keep the
  same signatures.

### Added

- `pagination` prop with antd-style semantics: controlled or uncontrolled `current` /
  `pageSize`, client-side slicing when `total` is omitted, server-side mode when
  `total` is provided, a built-in themeable pager (page numbers, prev / next, optional
  page-size options and `showTotal` text), `hideOnSinglePage`, and a `render` escape
  hatch. Changing the page scrolls the table back to the top. New exported types:
  `PaginationConfig`, `PaginationRenderProps`.
- Exported helper types `ColumnAlign`, `FixedSide`, `SortOrder` and `CheckboxAlign`.
- Web renders `role="table" / rowgroup / row / columnheader / cell` on the DOM tree.
- Dual ESM + CommonJS build with matching type definitions via
  `react-native-builder-bob`; `exports` now declares `import` / `require` / `source`
  conditions.

### Changed

- **Web renderer rewritten around a single native scroll container.** The header is
  `position: sticky` at the top, fixed columns are sticky groups at the start / end
  of each row, and both axes are scrolled by the browser compositor. Rows are
  windowed by an in-house virtualizer (Fenwick-tree height index, slot recycling via
  CSS `order`, `requestAnimationFrame`-batched window updates, scroll anchoring when
  rows above the viewport are re-measured). Nothing on the scroll path touches React
  state any more. Previously every row owned its own horizontal `ScrollView` and was
  synchronised through JS broadcasts, which is what made horizontal scrolling — and
  fixed columns in particular — drop frames on real phones.
- Fixed columns are now pinned as one group per side instead of one element per
  cell, on both platforms. The number of sticky / animated nodes no longer grows
  with the number of fixed columns.
- Native fixed columns, full-width panels and the expand / collapse transition are
  driven by Reanimated on the UI thread. The transition no longer commits a frame
  every 16 ms on the JS thread.
- Row selection: `onChange` keeps selected keys that are not part of the current
  `data` (appended after the in-data keys) so selections survive server-side paging.
  The header checkbox operates on the current page; `selectAll()` /
  `clearSelection()` operate on all of `data`.
- `sub-table` mode without `onExpandFetch` no longer reports the sub-table as empty
  when `getSubTable` returns rows.
- Fixed column groups follow the row background declared in `rowStyle`, not only
  stripe / highlight colours.
- Source tree reorganised into `core/` (pure logic, no React Native imports),
  `hooks/`, `components/`, `native/` and `web/`; comments trimmed to intent.
- Tooling: Prettier, husky + lint-staged pre-commit, coverage gates in CI, and the
  example app is exported for web in CI to catch Metro / react-native-web resolution
  issues.

### Removed

- `refreshing`, `onRefresh`, `onEndReached`, `onEndReachedThreshold` (see migration).

### Fixed

- Web: dragging the table past its horizontal edges no longer rubber-bands. The scroll
  container now uses `overscroll-behavior: none` (was `contain`, which keeps the element's
  own bounce) and a touch guard cancels gestures that start at a horizontal edge and drag
  outwards, so nothing chains to the page either. Vertical scrolling stays native. Hosts
  should add `html, body { overscroll-behavior: none; }` to stop the page itself from
  bouncing; the example app does this through `public/index.html`.

## 1.0.5 - 2026-07-24

### Added

- Added an expand/collapse transition for expanded rows: height expands with a fade-in
  and collapses in reverse before unmounting. The new `expandAnimationDuration` prop
  controls the duration (default `200`ms; pass `0` to disable and restore the previous
  mount/unmount behavior). The animation commits layout frame by frame, so it behaves
  identically on the new architecture (Fabric), the old architecture, and web; content
  height changes (e.g. an async sub-table replacing its loading panel) reflow naturally
  after settling, and rows recycled by FlashList render their target state without
  replaying the animation.
- Added `onRowPress(record, index)`. With expandable rows the callback fires first and
  the expansion toggles afterwards; rows without expansion become pressable when the
  prop is set. Horizontal drags never trigger the callback.
- Added the `animated` parameter to `DataTableHandle.scrollToTop(animated?)` for smooth
  scrolling, matching `scrollToIndex` and `scrollToEnd`.

## 1.0.4 - 2026-07-24

### Added

- Added `DataTableHandle.scrollToIndex(index, animated?)`, `scrollToEnd(animated?)`, and
  `scrollToLeft()` for programmatic vertical and horizontal scrolling.
- Added accessibility roles and states to sortable header cells and the pressable
  wrappers around custom row/header checkboxes (the built-in checkbox already had them).
- Added hook test suites covering the ghost-measurement state machine
  (`useColumnMeasure`), row selection, and expandable rows.

### Changed

- Widened peer ranges to `react >=19.0.0 <20` and `react-native >=0.78.0` so consumers
  are no longer pinned to a single React Native minor release.
- Declared an explicit `exports` map and `sideEffects: false` in `package.json` for
  stricter entry resolution and better web tree-shaking.
- Raised the `@shopify/flash-list` peer requirement to `>=2.2.1`: the sticky-header
  sentinel (`stickyHeaderIndices=[0]`) triggers a FlashList bug fixed in 2.2.1 where the
  whole list disappears (blank table) after a fast fling, and 2.2.2 fixed a related
  viewability out-of-bounds during fast scrolling ([Shopify/flash-list#2069](https://github.com/Shopify/flash-list/pull/2069)).
- Row keys are now computed once per data change and shared across duplicate-key
  detection, ghost gating, and the FlashList `keyExtractor`, removing redundant
  full passes over user callbacks.

## 1.0.3 - 2026-07-16

### Added

- Added `DataTableHandle.scrollToTop()` for resetting vertical position after filtering to a shorter data set.

### Fixed

- Kept the injected selection column after existing left-fixed columns or before existing right-fixed columns.
- Remeasured adaptive columns when row-selection mode or its merged host column changes.

## 1.0.2 - 2026-07-16

### Added

- Full English documentation in `README.en.md`.
- GitHub Actions workflow for publishing to npm through trusted publishing.
- Repository, homepage, and issue tracker metadata for npm.

### Changed

- Reorganized and expanded the Chinese README.

## 1.0.1 - 2026-07-16

### Changed

- Changed the package license to MIT to allow third-party open-source use.

## 1.0.0 - 2026-07-16

### Added

- Initial public release of the React Native data table.
- FlashList v2 virtualization, fixed columns, adaptive widths, row selection,
  controlled sorting, expandable rows, asynchronous sub-tables, themes, and borders.
