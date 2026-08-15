import client from './client';

// 用户列表
export function getUsers(params: { page?: number; size?: number; role?: string }) {
  return client.get('/admin/users', { params });
}

// 冻结/解冻用户
export function toggleUserStatus(userId: number, status: number) {
  return client.put(`/admin/users/${userId}/status?status=${status}`);
}

// 用户详情（含关联统计 + 志愿者资料）
export function getUserDetail(userId: number) {
  return client.get(`/admin/users/${userId}`);
}
