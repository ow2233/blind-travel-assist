/**
 * 日期格式化工具。后端返回 yyyy-MM-dd HH:mm:ss。
 */
import dayjs from 'dayjs';

const DT_FMT = 'YYYY-MM-DD HH:mm:ss';

/** 时间字符串 → 友好显示（今天/昨天/日期） */
export function formatTime(input?: string | null): string {
  if (!input) return '';
  const d = dayjs(input);
  if (!d.isValid()) return '';
  const today = dayjs().startOf('day');
  const that = d.startOf('day');
  const diff = today.diff(that, 'day');
  const hm = d.format('HH:mm');
  if (diff === 0) return `今天 ${hm}`;
  if (diff === 1) return `昨天 ${hm}`;
  return d.format('MM-DD HH:mm');
}

/** 预约时间输入：把 yyyy-MM-dd HH:mm 转后端要求的 yyyy-MM-dd HH:mm:ss */
export function toBackendTime(input: string): string {
  const d = dayjs(input);
  return d.isValid() ? d.format(DT_FMT) : input;
}

/** 默认预约时间（当前时刻 +2 小时，整小时） */
export function defaultSchedule(): string {
  return dayjs().add(2, 'hour').minute(0).second(0).format('YYYY-MM-DD HH:mm');
}
