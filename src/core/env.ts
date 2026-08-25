declare const process: { env: { NODE_ENV?: string } };

/** 开发期诊断开关；不用 __DEV__ 是为了让 core 在纯 Node / jsdom 环境也能运行 */
export const IS_DEV = process.env.NODE_ENV !== 'production';
