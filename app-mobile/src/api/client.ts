/**
 * Axios 实例：统一 baseURL、JWT 注入、401 处理。
 * - baseURL 默认取 EXPO_PUBLIC_API_URL（打包时内联，指向电脑局域网 IP）
 * - 启动时可从 AsyncStorage 恢复用户自定义的服务器地址（优先级最高）
 * - App「设置」里可运行时修改服务器地址，立即生效且持久化 → 实体包部署后改地址免重新打包
 * - 401 → 清除会话，路由守卫会自动跳登录
 */
import axios from 'axios';
import { useAuthStore } from '@/stores/auth';
import { STORAGE_KEYS, storage } from '@/utils/storage';

const DEFAULT_API_URL = 'http://localhost:8080/api/v1';
const BUILTIN_API_URL = process.env.EXPO_PUBLIC_API_URL?.trim() || '';

let apiBaseUrl = BUILTIN_API_URL || DEFAULT_API_URL;

export const client = axios.create({
  baseURL: apiBaseUrl,
  timeout: 20000,
});

client.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (resp) => resp,
  (error) => {
    if (error?.response?.status === 401) {
      useAuthStore.getState().clearSession();
    }
    return Promise.reject(error);
  }
);

/** 当前生效的 API 地址（含尾部 /api/v1），供设置页展示 */
export function getApiBaseUrl(): string {
  return apiBaseUrl;
}

/** 启动时恢复用户自定义的服务器地址（优先于打包内联值），幂等 */
export async function initApiBaseUrl(): Promise<void> {
  const saved = await storage.getConfig<string>(STORAGE_KEYS.serverAddress, '');
  const v = saved?.trim();
  if (v) applyBaseUrl(v);
}

/** 运行时设置服务器地址：立即生效 + 持久化。返回是否设置成功。 */
export async function setApiBaseUrl(url: string): Promise<boolean> {
  const v = normalizeBaseUrl(url);
  if (!v) return false;
  applyBaseUrl(v);
  await storage.setConfig(STORAGE_KEYS.serverAddress, v);
  return true;
}

function normalizeBaseUrl(url: string): string {
  let v = url.trim();
  if (!v) return '';
  if (!/^https?:\/\//i.test(v)) v = `http://${v}`;
  return v.replace(/\/+$/, '');
}

function applyBaseUrl(v: string) {
  apiBaseUrl = v;
  client.defaults.baseURL = v;
}

/** 从后端 Result 解包 data；业务错误（code != 0）抛 Error(message) */
export function unwrap<T>(resp: { data: { code: number; message: string; data: T } }): T {
  const { code, message, data } = resp.data;
  if (code !== 0 && code !== 200) {
    throw new Error(message || '请求失败');
  }
  return data;
}

/** 统一错误提示文本 */
export function errText(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const msg = (e.response?.data as { message?: string })?.message;
    if (msg) return msg;
    if (!e.response) return '无法连接服务器，请检查网络';
    return `请求失败(${e.response.status})`;
  }
  return e instanceof Error ? e.message : '未知错误';
}
