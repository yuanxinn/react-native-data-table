// jsdom 没有 ResizeObserver；react-native-web 的 onLayout 依赖它。这里提供一个可由测试手动触发的假实现。
class FakeResizeObserver {
  constructor(callback) {
    this.callback = callback;
    this.targets = new Set();
    FakeResizeObserver.instances.add(this);
  }
  observe(target) {
    this.targets.add(target);
  }
  unobserve(target) {
    this.targets.delete(target);
  }
  disconnect() {
    this.targets.clear();
    FakeResizeObserver.instances.delete(this);
  }
  /** 测试用：对所有已观察节点触发一次回调 */
  static flush() {
    FakeResizeObserver.instances.forEach((observer) => {
      const entries = [...observer.targets].map((target) => ({
        target,
        contentRect: target.getBoundingClientRect(),
      }));
      if (entries.length > 0) observer.callback(entries, observer);
    });
  }
}
FakeResizeObserver.instances = new Set();
window.ResizeObserver = FakeResizeObserver;

// jsdom 没有实现元素级 scrollTo；虚拟化引擎的滚动方法依赖它
if (typeof window.HTMLElement.prototype.scrollTo !== 'function') {
  window.HTMLElement.prototype.scrollTo = function scrollTo(options) {
    if (options && typeof options === 'object') {
      if (options.top != null) this.scrollTop = options.top;
      if (options.left != null) this.scrollLeft = options.left;
    }
  };
}
