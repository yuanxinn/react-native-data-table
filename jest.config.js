/**
 * 两套测试环境：
 * - native：@react-native/jest-preset，跑 core / hooks / components / native renderer；
 * - web：jsdom + react-native-web，只跑 *.web.test.tsx，验证单容器渲染层的 DOM 结构与虚拟化。
 *
 * reanimated / worklets 在 Jest 里拿不到原生模块（官方 setUpTests 在 RN preset 下仍会解析 .native 实现），
 * 两套环境统一用 jest/mocks 下的替身：共享值即普通对象、动画立即到达终值。
 * 因此动画手感与 UI 线程行为只能真机验证，测试只做结构性断言。
 */
const animationMocks = {
  '^react-native-reanimated$': '<rootDir>/jest/mocks/reanimated.js',
  '^react-native-worklets$': '<rootDir>/jest/mocks/worklets.js',
};

module.exports = {
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.test.{ts,tsx}',
    '!src/index.ts',
    '!src/**/__mocks__/**',
  ],
  coverageThreshold: {
    global: { statements: 70, branches: 60, functions: 70, lines: 70 },
    'src/core/': { statements: 90, branches: 85, functions: 90, lines: 90 },
  },
  projects: [
    {
      displayName: 'native',
      preset: '@react-native/jest-preset',
      roots: ['<rootDir>/src'],
      testMatch: ['**/*.test.ts', '**/*.test.tsx'],
      testPathIgnorePatterns: ['/node_modules/', '\\.web\\.test\\.tsx?$'],
      moduleNameMapper: animationMocks,
      // FlashList 发布的是 ESM，需要交给 babel 转译
      transformIgnorePatterns: [
        'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@shopify/flash-list)/)',
      ],
      // FlashList 官方 Jest 支持：mock 布局测量，列表项才会在测试环境里渲染
      setupFiles: [require.resolve('@shopify/flash-list/jestSetup')],
    },
    {
      displayName: 'web',
      roots: ['<rootDir>/src'],
      testEnvironment: 'jsdom',
      testMatch: ['**/*.web.test.ts', '**/*.web.test.tsx'],
      transform: { '^.+\\.(js|ts|tsx)$': 'babel-jest' },
      transformIgnorePatterns: ['node_modules/(?!(react-native-web)/)'],
      moduleNameMapper: {
        '^react-native$': 'react-native-web',
        '^@shopify/flash-list$': '<rootDir>/jest/mocks/flash-list.js',
        ...animationMocks,
      },
      setupFiles: ['<rootDir>/jest/setup-web.js'],
    },
  ],
};
