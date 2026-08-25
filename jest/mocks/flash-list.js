// Web 渲染层不使用 FlashList；提供空实现避免 jsdom 下解析原生依赖
const React = require('react');
module.exports = {
  FlashList: React.forwardRef(function FlashList() {
    return null;
  }),
};
