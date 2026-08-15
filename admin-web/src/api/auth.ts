import client from './client';

// 登录
export function login(account: string, password: string) {
  return client.post('/auth/login', { account, password });
}

// 获取当前用户信息
export function getMe() {
  return client.get('/auth/me');
}
