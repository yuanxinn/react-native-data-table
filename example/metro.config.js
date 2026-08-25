const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const root = path.resolve(__dirname, '..');
const config = getDefaultConfig(__dirname);

// 监听库源码目录，并把包名直接解析到 src/index.ts，改库代码即时热更新，无需 build。
// 只监听 src/ 而不是整个父目录：父目录包含本工程时 Expo 的 node 文件爬虫会失效（watchman 无此问题，但 CI 没有）。
config.watchFolders = [path.join(root, 'src')];
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@bestcoder/react-native-data-table') {
    return { type: 'sourceFile', filePath: path.join(root, 'src', 'index.ts') };
  }
  return context.resolveRequest(context, moduleName, platform);
};

// 屏蔽父目录 node_modules，避免解析到两份 react / react-native；库源码的依赖统一从 example 取
const escaped = path.join(root, 'node_modules').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
config.resolver.blockList = [new RegExp(`${escaped}/.*`)];
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')];

module.exports = config;
