# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
