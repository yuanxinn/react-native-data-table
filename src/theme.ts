import { createContext, useContext } from 'react';

/** 组件消费的全部颜色都收敛于此，通过 DataTable 的 theme prop 覆盖 */
export interface DataTableTheme {
  /** 表头背景、展开区背景、斑马纹奇数行默认背景 */
  headerBg: string;
  /** 数据行背景、Checkbox 底色、斑马纹偶数行默认背景 */
  rowBg: string;
  text: string;
  /** 次级文字：加载失败 / 空态 / 分页器说明 */
  textSecondary: string;
  /** Checkbox 选中、排序激活、加载转圈、分页当前页 */
  primary: string;
  /** 行按压高亮默认色 */
  primaryLight: string;
  /** 主色之上的前景：Checkbox 对勾 / 半选横杠 / 分页当前页数字 */
  onPrimary: string;
  line: string;
  /** 禁用 / 未激活态 */
  disabled: string;
}

export const DEFAULT_DATA_TABLE_THEME: DataTableTheme = {
  headerBg: '#F5F6FA',
  rowBg: '#FFFFFF',
  text: '#1A1C22',
  textSecondary: '#717682',
  primary: '#2E62EB',
  primaryLight: '#E8EEFF',
  onPrimary: '#FFFFFF',
  line: '#EEEFF3',
  disabled: '#C4C8D2',
};

export function resolveTheme(theme?: Partial<DataTableTheme>): DataTableTheme {
  return theme ? { ...DEFAULT_DATA_TABLE_THEME, ...theme } : DEFAULT_DATA_TABLE_THEME;
}

const DataTableThemeContext = createContext<DataTableTheme>(DEFAULT_DATA_TABLE_THEME);

export const DataTableThemeProvider = DataTableThemeContext.Provider;

export function useDataTableTheme(): DataTableTheme {
  return useContext(DataTableThemeContext);
}
