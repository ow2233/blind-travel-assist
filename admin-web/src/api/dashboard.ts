import client from './client';

// 数据总览
export function getDashboard() {
  return client.get('/admin/dashboard');
}
