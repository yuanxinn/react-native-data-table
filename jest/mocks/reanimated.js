// Web 测试环境的 reanimated 替身：共享值即普通对象，动画立即到达终值，动画组件退化为普通组件
const React = require('react');
const { View, ScrollView } = require('react-native');

const useSharedValue = (init) =>
  React.useRef({
    value: init,
    get() {
      return this.value;
    },
    set(next) {
      this.value = typeof next === 'function' ? next(this.value) : next;
    },
  }).current;
const useAnimatedStyle = (factory) => factory();
const useAnimatedRef = () => React.useRef(null);
const useAnimatedScrollHandler = () => () => {};
const useDerivedValue = (factory) => ({ value: factory() });
const withTiming = (value, _config, callback) => {
  callback?.(true);
  return value;
};
const cancelAnimation = () => {};
const Animated = {
  View: React.forwardRef(function AnimatedView(props, ref) {
    return React.createElement(View, { ...props, ref });
  }),
  ScrollView: React.forwardRef(function AnimatedScrollView(props, ref) {
    return React.createElement(ScrollView, { ...props, ref });
  }),
};

module.exports = {
  __esModule: true,
  default: Animated,
  Easing: { out: (f) => f, cubic: (t) => t, inOut: (f) => f },
  useSharedValue,
  useAnimatedStyle,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useDerivedValue,
  withTiming,
  cancelAnimation,
};
