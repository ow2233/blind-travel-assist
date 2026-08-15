/**
 * 认证接口：登录/注册/当前用户/刷新 token。
 */
import { client, unwrap } from './client';
import type { LoginResponse, User } from '@/types/api';

export interface LoginParams {
  account: string;
  password: string;
}

export interface RegisterParams {
  phone: string;
  password: string;
  realName: string;
  role: 'BLIND' | 'VOLUNTEER' | 'FAMILY';
  disabilityType?: 'STICK' | 'WHEELCHAIR' | 'GUIDE_DOG';
}

export async function login(params: LoginParams): Promise<LoginResponse> {
  return unwrap(await client.post('/auth/login', params));
}

export async function register(params: RegisterParams): Promise<LoginResponse> {
  return unwrap(await client.post('/auth/register', params));
}

export async function getMe(): Promise<User> {
  return unwrap(await client.get('/auth/me'));
}

export async function refreshToken(): Promise<LoginResponse> {
  return unwrap(await client.post('/auth/refresh'));
}
