import client from './client';

// 进行中的任务列表
export function getActiveTrips(params: { page?: number; size?: number }) {
  return client.get('/admin/trips/active', { params });
}

// 所有活跃任务
export function getAllActiveTrips(params: { page?: number; size?: number }) {
  return client.get('/trips/active', { params });
}

// 任务详情
export function getTripDetail(tripId: number) {
  return client.get(`/trips/${tripId}`);
}

// 全部行程（管理员，可状态筛选）
export function getAllTrips(params: { page?: number; size?: number; status?: string }) {
  return client.get('/admin/trips', { params });
}

// 管理员取消行程
export function cancelTrip(tripId: number, reason: string) {
  return client.put(`/admin/trips/${tripId}/cancel`, null, { params: { reason } });
}

// 管理员改派志愿者
export function reassignVolunteer(tripId: number, volunteerId: number) {
  return client.put(`/admin/trips/${tripId}/reassign`, null, { params: { volunteerId } });
}

// 更新行程段进度（DEPARTURE/TRANSIT/ARRIVAL/SERVICE，progress 0未开始 1进行中 2已完成）
export function updateTripSegment(tripId: number, segmentType: string, progress: number) {
  return client.put(`/trips/${tripId}/segments/${segmentType}`, null, { params: { progress } });
}
