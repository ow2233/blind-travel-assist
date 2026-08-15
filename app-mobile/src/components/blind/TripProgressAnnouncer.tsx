/**
 * 行程进度自动播报挂载点（D2）：挂到盲人端根布局，自身不渲染任何 UI。
 */
import { useTripProgressAnnouncer } from '@/hooks/useTripProgressAnnouncer';

export function TripProgressAnnouncer() {
  useTripProgressAnnouncer();
  return null;
}
