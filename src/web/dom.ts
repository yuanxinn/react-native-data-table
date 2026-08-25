import type { RefObject } from 'react';
import type { ViewStyle } from 'react-native';

/**
 * RN 的 ViewStyle 不声明 sticky / overflowX 等 CSS 属性，react-native-web 会原样透传。
 * 类型放行只在这里做一次，其它 Web 文件不再出现样式断言。
 */
export function webStyle(style: Record<string, unknown>): ViewStyle {
  return style as ViewStyle;
}

export const STICKY_LEFT = webStyle({ position: 'sticky', left: 0 });
export const STICKY_RIGHT = webStyle({ position: 'sticky', right: 0 });
export const STICKY_TOP = webStyle({ position: 'sticky', top: 0 });

/** react-native-web 的 View ref 指向宿主 DOM 节点 */
export function domNode(ref: RefObject<unknown>): HTMLElement | null {
  return (ref.current as HTMLElement | null) ?? null;
}
