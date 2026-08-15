/**
 * App 运行时配置（可持久化，非敏感）：
 * - asrMode：语音识别用 mock（键盘模拟）还是 cloud（真实云端）
 * - shakeEnabled：摇一摇 SOS 是否启用
 * - speakEnabled：全局语音播报开关
 */
import { create } from 'zustand';
import { STORAGE_KEYS, storage } from '@/utils/storage';

export type AsrMode = 'mock' | 'cloud';

interface AppState {
  asrMode: AsrMode;
  shakeEnabled: boolean;
  speakEnabled: boolean;
  /** 持久化恢复是否完成（页面需等待再渲染开关态） */
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setAsrMode: (m: AsrMode) => Promise<void>;
  setShakeEnabled: (v: boolean) => Promise<void>;
  setSpeakEnabled: (v: boolean) => Promise<void>;
}

const DEFAULT_ASR_MODE: AsrMode =
  process.env.EXPO_PUBLIC_ASR_MODE === 'mock' ? 'mock' : 'cloud';

export const useAppStore = create<AppState>((set) => ({
  asrMode: DEFAULT_ASR_MODE,
  shakeEnabled: true,
  speakEnabled: true,
  hydrated: false,

  async hydrate() {
    const [asrMode, shakeEnabled, speakEnabled] = await Promise.all([
      storage.getConfig<AsrMode>(STORAGE_KEYS.asrMode, DEFAULT_ASR_MODE),
      storage.getConfig<boolean>(STORAGE_KEYS.shakeEnabled, true),
      storage.getConfig<boolean>(STORAGE_KEYS.speakEnabled, true),
    ]);
    set({ asrMode, shakeEnabled, speakEnabled, hydrated: true });
  },

  async setAsrMode(m) {
    await storage.setConfig(STORAGE_KEYS.asrMode, m);
    set({ asrMode: m });
  },

  async setShakeEnabled(v) {
    await storage.setConfig(STORAGE_KEYS.shakeEnabled, v);
    set({ shakeEnabled: v });
  },

  async setSpeakEnabled(v) {
    await storage.setConfig(STORAGE_KEYS.speakEnabled, v);
    set({ speakEnabled: v });
  },
}));
