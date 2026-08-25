# DataTable Example

库的本地演示工程（Expo SDK 57）。Metro 把 `@bestcoder/react-native-data-table` 直接解析到上级目录的 `src/`，改库源码即时热更新，无需 build。

## 运行

```bash
cd example
npm install
npm run ios      # 或 npm run android / npm run web
```

真机浏览器验证：`npm run web` 后用手机访问终端打印的局域网地址（或 DevTools 触摸模拟），重点看「压测」页的横向 / 纵向滑动。

`public/index.html` 覆盖了 Expo 默认页面模板，只多了一条 `html, body { overscroll-behavior: none }`——表格内部到边不回弹，页面本身也不能被带着晃；宿主项目需要自己做同样的事。

`metro.config.js` 里的两处特殊配置（只监听 `../src`、`app.json` 关闭 `experiments.onDemandFilesystem`）是 Expo 57 下 `expo export` 能打到父目录源码的前提，别删。

## 演示

| Tab      | 内容                                                   |
| -------- | ------------------------------------------------------ |
| 综合     | 行选择、受控排序、自定义展开面板、命令式滚动句柄       |
| 压测     | 数千到数万行 × 20–40 列 + 左右固定列，右下角有 JS 帧率 |
| 分页     | 前端切片与服务端分页两种模式，勾选跨页保留             |
| 异步子表 | 展开行触发模拟取数，子列按 colIndex 对齐父表           |
| 展开动画 | 切换 `expandAnimationDuration` 对比手感                |
| 选择合并 | 选择框并入数据列，禁用行                               |
| 主题边框 | 主题色、竖线 + 外框、自定义斑马纹                      |
