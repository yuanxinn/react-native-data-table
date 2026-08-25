import { useEffect, useRef } from 'react';

/** 把最新值放进 ref，供稳定回调在事件时读取（提交后同步，事件处理器总能读到最新值） */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
