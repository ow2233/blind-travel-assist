import client from './client';

// 待审核志愿者
export function getPendingVolunteers(params: { page?: number; size?: number }) {
  return client.get('/admin/volunteers/pending', { params });
}

// 审核志愿者
export function auditVolunteer(profileId: number, status: string, remark: string) {
  return client.put(`/admin/volunteers/${profileId}/audit`, { status, remark });
}
