import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

/** 用 requestAnimationFrame 统计每秒帧数：Web 上反映主线程是否被滚动逻辑拖慢 */
export function FpsMeter() {
  const [fps, setFps] = useState(0);

  useEffect(() => {
    let frames = 0;
    let last = Date.now();
    let handle = 0;
    const tick = () => {
      frames += 1;
      const now = Date.now();
      if (now - last >= 1000) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, []);

  return <Text style={[styles.badge, fps > 0 && fps < 50 ? styles.slow : null]}>JS {fps} fps</Text>;
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(17, 24, 39, 0.85)',
    color: '#fff',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    zIndex: 100,
  },
  slow: {
    backgroundColor: '#dc2626',
  },
});
