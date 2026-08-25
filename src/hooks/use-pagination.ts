import { useCallback, useMemo, useState } from 'react';

import { DEFAULT_PAGE_SIZE, resolvePagination, slicePage } from '../core/pagination';
import type { PaginationState } from '../core/pagination';
import type { PaginationConfig } from '../types';
import { useLatest } from './use-latest';

const EMPTY_CONFIG: PaginationConfig = {};

/**
 * 分页状态：current / pageSize 受控优先、否则内部维护；
 * 传 total 视为服务端分页（data 即当前页），否则前端切片。
 */
export function usePagination<T>(data: T[], pagination: PaginationConfig | false | undefined) {
  const enabled = pagination != null && pagination !== false;
  const config = enabled ? pagination : EMPTY_CONFIG;

  const [innerCurrent, setInnerCurrent] = useState(config.defaultCurrent ?? 1);
  const [innerPageSize, setInnerPageSize] = useState(config.defaultPageSize ?? DEFAULT_PAGE_SIZE);
  const current = config.current ?? innerCurrent;
  const pageSize = config.pageSize ?? innerPageSize;
  const serverSide = config.total != null;
  const total = serverSide ? config.total! : data.length;

  const state = useMemo<PaginationState>(
    () => resolvePagination({ current, pageSize, total }),
    [current, pageSize, total],
  );

  const pageRows = useMemo(
    () => (!enabled || serverSide ? data : slicePage(data, state.current, state.pageSize)),
    [data, enabled, serverSide, state],
  );

  const latest = useLatest({ config, total });
  const setPage = useCallback(
    (page: number, size: number) => {
      const { config: cfg, total: count } = latest.current;
      const next = resolvePagination({ current: page, pageSize: size, total: count });
      if (cfg.current == null) setInnerCurrent(next.current);
      if (cfg.pageSize == null) setInnerPageSize(next.pageSize);
      cfg.onChange?.(next.current, next.pageSize);
    },
    [latest],
  );

  return {
    enabled,
    config,
    state,
    pageRows,
    setPage,
    hidden: !enabled || (config.hideOnSinglePage === true && state.pageCount <= 1),
  };
}
