import client from './client';

// SOS 告警列表
export function getSosAlerts(params: { page?: number; size?: number }) {
  return client.get('/admin/sos-alerts', { params });
}

// 下载 SOS 录音（返回 Blob 对象 URL，供 <audio> 播放；接口需要 JWT，不能直接 <audio src>）
export async function downloadSosAudio(tripId: number): Promise<string> {
  const res = await client.get(`/trips/${tripId}/sos/audio`, { responseType: 'blob' });
  return URL.createObjectURL(res.data);
}

// 投诉列表
export function getComplaints(params: { page?: number; size?: number; status?: string }) {
  return client.get('/admin/complaints', { params });
}

// 处理投诉
export function handleComplaint(id: number, result: string, remark: string) {
  return client.put(`/admin/complaints/${id}/handle`, null, { params: { result, remark } });
}
