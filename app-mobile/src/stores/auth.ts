/**
 * 认证状态：token + 用户信息，启动时从 secure-store 恢复。
 */
import { create } from 'zustand';
import type { LoginResponse, Role, User } from '@/types/api';
import { STORAGE_KEYS, storage } from '@/utils/storage';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;
  /** 启动时从本地恢复的进行中标记（路由守卫依赖它避免白屏跳错页） */
  isLoading: boolean;

  hydrate: () => Promise<void>;
  setSession: (login: LoginResponse) => Promise<void>;
  setUser: (user: User) => void;
  clearSession: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  refreshToken: null,
  user: null,
  isLoading: true,

  async hydrate() {
    try {
      const token = await storage.getSecure(STORAGE_KEYS.accessToken);
      const refresh = await storage.getSecure(STORAGE_KEYS.refreshToken);
      const userJson = await storage.getSecure(STORAGE_KEYS.user);
      if (token && userJson) {
        const user = JSON.parse(userJson) as User;
        set({ accessToken: token, refreshToken: refresh, user, isLoading: false });
        return;
      }
    } catch {
      // 恢复失败按未登录处理
    }
    set({ accessToken: null, refreshToken: null, user: null, isLoading: false });
  },

  async setSession(login) {
    const user: User = {
      id: login.userId,
      username: login.username,
      realName: login.realName,
      phone: login.phone,
      role: login.role,
      disabilityType: login.disabilityType ?? null,
      status: 1,
      verified: true,
      createdAt: '',
    };
    await Promise.all([
      storage.setSecure(STORAGE_KEYS.accessToken, login.accessToken),
      storage.setSecure(STORAGE_KEYS.refreshToken, login.refreshToken),
      storage.setSecure(STORAGE_KEYS.user, JSON.stringify(user)),
    ]);
    set({ accessToken: login.accessToken, refreshToken: login.refreshToken, user });
  },

  setUser(user) {
    set({ user });
  },

  async clearSession() {
    await Promise.all([
      storage.deleteSecure(STORAGE_KEYS.accessToken),
      storage.deleteSecure(STORAGE_KEYS.refreshToken),
      storage.deleteSecure(STORAGE_KEYS.user),
    ]);
    set({ accessToken: null, refreshToken: null, user: null });
  },

  async logout() {
    await get().clearSession();
  },
}));

/** 便捷派生 */
export const selectRole = (s: AuthState): Role | null => s.user?.role ?? null;
export const selectIsLoggedIn = (s: AuthState): boolean => !!s.accessToken;
