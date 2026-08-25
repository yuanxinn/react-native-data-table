import { createElement, isValidElement } from 'react';
import type { ComponentType, ReactElement } from 'react';

/** ListHeader / Footer / Empty 兼容「组件类型」与「元素」两种传法 */
export function renderNode(node?: ComponentType | ReactElement | null): ReactElement | null {
  if (!node) return null;
  return isValidElement(node) ? node : createElement(node as ComponentType);
}
