/**
 * 通知接口。
 */
import { client, unwrap } from './client';
import type { AppNotification, PageResult } from '@/types/api';

export async function listNotifications(page = 1, size = 20): Promise<PageResult<AppNotification>> {
  return unwrap(await client.get('/notifications', { params: { page, size } }));
}

export async function unreadCount(): Promise<number> {
  const data = await unwrap<{ count: number } | number>(await client.get('/notifications/unread-count'));
  // 兼容后端返回 {count} 或裸数字
  return typeof data === 'number' ? data : (data?.count ?? 0);
}

export async function markRead(id: number): Promise<void> {
  return unwrap(await client.put(`/notifications/${id}/read`));
}
