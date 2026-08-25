// Web 测试环境：worklet 线程不存在，调度即同步调用
module.exports = {
  scheduleOnRN: (fn, ...args) => fn(...args),
  runOnJS:
    (fn) =>
    (...args) =>
      fn(...args),
  runOnUI:
    (fn) =>
    (...args) =>
      fn(...args),
};
