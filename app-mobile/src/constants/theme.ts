/**
 * 全局主题：与 admin-web 一致的主色 #1677ff，并针对视障用户放大字体、提高对比度。
 * 所有页面样式统一从这里取，避免散落魔数。
 */

export const Colors = {
  primary: '#1677ff',
  primaryPress: '#0d5bcc',
  sos: '#e12b2b',
  sosPress: '#b81f1f',
  bg: '#f5f7fa',
  card: '#ffffff',
  border: '#e5e6eb',
  text: '#1f1f1f',
  textSecondary: '#60646c',
  textOnPrimary: '#ffffff',
  success: '#52c41a',
  warning: '#fa8c16',
  danger: '#ff4d4f',
  // 角色色（与 admin-web ROLE_MAP 一致）
  roleBlind: '#1677ff',
  roleVolunteer: '#52c41a',
  roleFamily: '#722ed1',
  roleAdmin: '#f5222d',
} as const;

/**
 * 字号：视障友好，比常规 RN App 明显更大。
 * 正文/按钮建议 ≥18，标题 ≥26。
 */
export const FontSize = {
  xs: 14,
  sm: 18, // 常规正文
  md: 22,
  lg: 28, // 页面标题
  xl: 34, // 首页大按钮
  sos: 48, // SOS 大按钮文字
  banner: 20,
} as const;

/** 触控目标：无障碍要求 ≥48dp，SOS 等关键操作用 ≥96dp */
export const TouchTarget = {
  min: 48,
  large: 64,
  sos: 160,
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
} as const;

/** 行程状态 → 中文 + 颜色（与后端枚举一致） */
export const TRIP_STATUS_MAP: Record<string, { label: string; color: string }> = {
  PENDING: { label: '待接单', color: Colors.warning },
  MATCHED: { label: '已匹配', color: Colors.primary },
  IN_PROGRESS: { label: '进行中', color: Colors.primary },
  COMPLETED: { label: '已完成', color: Colors.success },
  CANCELLED: { label: '已取消', color: Colors.textSecondary },
};

/** 出行目的 */
export const PURPOSE_MAP: Record<string, string> = {
  ERRAND: '办事',
  LEISURE: '休闲',
  COMMUTE: '通勤',
};

/** 出行方式 */
export const TRANSPORT_MAP: Record<string, string> = {
  TAXI: '打车',
  BUS: '公交',
  SUBWAY: '地铁',
  WALK: '步行',
};

/** 四段进度：key、名称、完成播报词 */
export const SEGMENTS = [
  { key: 'DEPARTURE', label: '出发段', done: '已出发' },
  { key: 'TRANSIT', label: '路程段', done: '已上车' },
  { key: 'ARRIVAL', label: '到达段', done: '已到达' },
  { key: 'SERVICE', label: '办事段', done: '办事完成' },
] as const;

/** 场所类别 */
export const PLACE_CATEGORY_MAP: Record<string, string> = {
  HOSPITAL: '医院',
  BANK: '银行',
  PHARMACY: '药店',
  SUPERMARKET: '超市',
  CIVIL_AFFAIRS: '民政局',
  COMMUNITY: '社区',
  POST: '邮局',
  TELECOM: '营业厅',
  STATION: '车站',
  PARK: '公园',
};
