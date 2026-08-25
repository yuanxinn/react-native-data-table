import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

/** App 端横向滚动状态：偏移量由原生滚动事件直接写入 UI 线程的 shared value，不经过 React */
export interface NativeScrollState {
  scrollX: SharedValue<number>;
  /** 最大横向偏移；固定列位移必须夹在 [0, maxScroll]，否则重测变窄后固定列脱位 */
  maxScroll: number;
}

const NativeScrollContext = createContext<NativeScrollState | null>(null);

export const NativeScrollProvider = NativeScrollContext.Provider;

export function useNativeScroll(): NativeScrollState {
  const state = useContext(NativeScrollContext);
  if (!state) throw new Error('[DataTable] 缺少 NativeScrollProvider');
  return state;
}
