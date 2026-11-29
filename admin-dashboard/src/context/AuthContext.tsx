import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { invalidateAdminCache } from '../services/adminApi';
import {
  loginAdminRequest,
  logoutAdminRequest,
  refreshAuthSession,
  registerUnauthorizedHandler,
  setAuthSessionTokens,
  updateProfileRequest,
} from '../services/authApi';
import type { AuthUser } from '../types/admin';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  hasPermission: (permission: string) => boolean;
  login: (email: string, password: string, rememberMe: boolean) => Promise<AuthUser>;
  logout: () => Promise<void>;
  updateProfile: (fullName: string, phone?: string) => Promise<AuthUser>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        const refreshed = await refreshAuthSession();
        if (active && refreshed) {
          setUser(refreshed.user);
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    };
    void restoreSession();

    const unregister = registerUnauthorizedHandler(() => {
      setAuthSessionTokens(null, null);
      invalidateAdminCache();
      setUser(null);
    });

    return () => {
      active = false;
      unregister();
    };
  }, []);

  const hasPermission = useCallback(
    (permission: string) => {
      if (!user) return false;
      if (user.role === 'SUPER_ADMIN') return true;
      return user.permissions.includes(permission);
    },
    [user]
  );

  const login = useCallback(async (email: string, password: string, rememberMe: boolean) => {
    const res = await loginAdminRequest({ email, password, remember_me: rememberMe });
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    await logoutAdminRequest();
    invalidateAdminCache();
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (fullName: string, phone?: string) => {
    const updated = await updateProfileRequest({ full_name: fullName, phone });
    setUser(updated);
    return updated;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isInitializing,
        hasPermission,
        login,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
