import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { getMe } from '../api/auth';

interface User {
  userId: number;
  realName: string;
  role: string;
}

interface AuthCtx {
  user: User | null;
  token: string | null;
  login: (token: string, user: User) => void;
  logout: () => void;
  isLoggedIn: () => boolean;
}

const USER_KEY = 'adminUser';

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(localStorage.getItem('accessToken'));
  const [user, setUser] = useState<User | null>(readStoredUser);

  const login = useCallback((t: string, u: User) => {
    localStorage.setItem('accessToken', t);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
    setToken(t);
    setUser(u);
  }, []);

  const logout = useCallback(() => {
    localStorage.clear();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }
    let cancelled = false;
    getMe()
      .then((res) => {
        if (cancelled) return;
        const d = res.data.data;
        if (!d || d.role !== 'ADMIN') {
          logout();
          return;
        }
        const next = { userId: d.userId, realName: d.realName, role: d.role };
        localStorage.setItem(USER_KEY, JSON.stringify(next));
        setUser(next);
      })
      .catch(() => {
        /* 401 由 axios 拦截器清会话 */
      });
    return () => {
      cancelled = true;
    };
  }, [token, logout]);

  const isLoggedIn = () => !!token;

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isLoggedIn }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
