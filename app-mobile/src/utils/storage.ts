/**
 * 存储封装：
 * - 敏感数据（token）→ expo-secure-store（加密）
 * - 普通配置 → AsyncStorage
 * 后续如需换存储后端（如 MMKV），只改此文件。
 */
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SECURE_PREFIX = 'bt_secure_';

async function setSecure(key: string, value: string) {
  await SecureStore.setItemAsync(SECURE_PREFIX + key, value);
}
async function getSecure(key: string): Promise<string | null> {
  return SecureStore.getItemAsync(SECURE_PREFIX + key);
}
async function deleteSecure(key: string) {
  await SecureStore.deleteItemAsync(SECURE_PREFIX + key);
}

const CONFIG_PREFIX = 'bt_cfg_';

async function setConfig(key: string, value: unknown) {
  await AsyncStorage.setItem(CONFIG_PREFIX + key, JSON.stringify(value));
}
async function getConfig<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(CONFIG_PREFIX + key);
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const storage = {
  setSecure,
  getSecure,
  deleteSecure,
  setConfig,
  getConfig,
};

/** 键名集中，避免散落 */
export const STORAGE_KEYS = {
  accessToken: 'accessToken',
  refreshToken: 'refreshToken',
  user: 'user',
  /** App 运行时配置（非敏感） */
  asrMode: 'asrModeV2', // 'mock' | 'cloud'；换键避免旧包默认 mock 粘在真机上
  shakeEnabled: 'shakeEnabled',
  speakEnabled: 'speakEnabled',
  /** 无障碍首启引导是否已播报（语音向导页） */
  amapAccessibilityGuided: 'amapAccessibilityGuided',
  /** 用户自定义的服务器地址（运行时覆盖打包内联值） */
  serverAddress: 'serverAddress',
  /** 上次行程目的地（GCJ-02）。搜索时若 GPS 仍停在这里，视为过期缓存 */
  lastTripDest: 'lastTripDest',
} as const;
