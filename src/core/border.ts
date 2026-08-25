import type { ViewStyle } from 'react-native';

import type { DataTableBorder } from '../types';

export interface ResolvedBorder {
  /** 行底横线（表头 / 数据行 / 展开区） */
  row: ViewStyle | null;
  /** 单元格右侧竖线，参与列宽测量 */
  cell: ViewStyle | null;
  outer: ViewStyle | null;
}

const NONE: ResolvedBorder = { row: null, cell: null, outer: null };

/**
 * 解析 border 配置。省略 → 仅横线；false → 全关；true → 默认横线；对象 → 三类线独立开关。
 * 默认线色 / 线宽由调用方注入（主题色与平台 hairline），本函数保持纯净。
 */
export function resolveBorder(
  border: boolean | DataTableBorder | undefined,
  defaultColor: string,
  defaultWidth: number,
): ResolvedBorder {
  if (border === false) return NONE;
  const cfg: DataTableBorder = border == null || border === true ? {} : border;
  const color = cfg.color ?? defaultColor;
  const width = cfg.width ?? defaultWidth;
  return {
    row: (cfg.horizontal ?? true) ? { borderBottomWidth: width, borderBottomColor: color } : null,
    cell: cfg.vertical ? { borderRightWidth: width, borderRightColor: color } : null,
    outer: cfg.outer ? { borderWidth: width, borderColor: color } : null,
  };
}
