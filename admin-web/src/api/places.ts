import client from './client';

// 场所列表（管理员，含未启用）
export function getPlaces(params: { page?: number; size?: number; category?: string }) {
  return client.get('/admin/places', { params });
}

// 新增场所
export function createPlace(data: Record<string, unknown>) {
  return client.post('/admin/places', data);
}

// 更新场所
export function updatePlace(id: number, data: Record<string, unknown>) {
  return client.put(`/admin/places/${id}`, data);
}

// 切换场所状态
export function togglePlaceStatus(id: number, status: number) {
  return client.put(`/admin/places/${id}/status?status=${status}`);
}
