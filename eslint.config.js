const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    // example 是独立 Expo 工程（自带依赖与 tsconfig），不参与库的 lint
    ignores: ['lib/*', 'dist/*', 'coverage/*', 'node_modules/*', 'example/*'],
  },
]);
