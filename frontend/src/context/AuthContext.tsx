import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { User, UserRole } from '@/types';
import { ROLE_MAP } from '@/types';
import { authService } from '@/services/authService';

export interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, remember: boolean) => Promise<User>;
  logout: () => Promise<void>;
  register: (userData: Record<string, unknown>) => Promise<void>;
  switchRole: (role: UserRole) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Map role to the correct dashboard path */
export function getDashboardPath(role: string): string {
  if (!role) return '/dashboard/innovator';
  const normalizedRole = role.toLowerCase();

  const roleMap: Record<string, string> = {
    innovator: '/dashboard/innovator',
    stu: '/dashboard/innovator',
    mentor: '/dashboard/mentor',
    mtr: '/dashboard/mentor',
    coordinator: '/dashboard/coordinator',
    crd: '/dashboard/coordinator',
    advisor: '/dashboard/advisor',
    adv: '/dashboard/advisor',
    uil: '/dashboard/uil',
    vp: '/dashboard/vp',
    president: '/dashboard/president',
    pres: '/dashboard/president',
  };

  const path = roleMap[normalizedRole] || '/dashboard/innovator';
  console.log(`[Auth] Mapping role "${role}" to path "${path}"`);
  return path;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(async () => {
    try {
      const refreshToken = localStorage.getItem('aastu_refresh_token') || sessionStorage.getItem('aastu_refresh_token');
      if (refreshToken) {
        await authService.logout(refreshToken);
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setUser(null);
      localStorage.removeItem('aastu_access_token');
      localStorage.removeItem('aastu_refresh_token');
      localStorage.removeItem('aastu_user');
      sessionStorage.removeItem('aastu_access_token');
      sessionStorage.removeItem('aastu_refresh_token');
      sessionStorage.removeItem('aastu_user');
    }
  }, []);

  // Initialize auth state from tokens (including Google OAuth callback)
  useEffect(() => {
    const initAuth = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const accessTokenParam = urlParams.get('access_token');
      const refreshTokenParam = urlParams.get('refresh_token');
      const roleParam = urlParams.get('role');

      // Handle OAuth callback tokens in URL
      if (accessTokenParam && refreshTokenParam) {
        localStorage.setItem('aastu_access_token', accessTokenParam);
        localStorage.setItem('aastu_refresh_token', refreshTokenParam);
        // Clean URL params
        window.history.replaceState({}, document.title, window.location.pathname);

        try {
          const userData = await authService.getMe();
          setUser(userData);
          localStorage.setItem('aastu_user', JSON.stringify(userData));
          setIsLoading(false);
          // Redirect to correct dashboard based on role
          const role = userData.role || (roleParam ? (ROLE_MAP[roleParam] || roleParam) : 'innovator');
          window.location.href = getDashboardPath(role);
          return;
        } catch (error) {
          console.error('Failed to fetch user after OAuth:', error);
          await logout();
          setIsLoading(false);
          return;
        }
      }

      // Normal session restore - check both localStorage and sessionStorage
      const token = localStorage.getItem('aastu_access_token') || sessionStorage.getItem('aastu_access_token');
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const userData = await authService.getMe();
        setUser(userData);
      } catch (error) {
        console.error('Failed to restore session:', error);
        await logout();
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, [logout]);

  const login = useCallback(async (email: string, password: string, remember: boolean): Promise<User> => {
    const response = await authService.login({ email, password });

    const { access_token, refresh_token, user: backendUser } = response.data;

    const mappedUser = authService.mapBackendUserToUser(backendUser);

    console.log('[Auth] Login successful. User:', mappedUser);

    setUser(mappedUser);

    const storage = remember ? localStorage : sessionStorage;

    storage.setItem('aastu_access_token', access_token);
    storage.setItem('aastu_refresh_token', refresh_token);
    storage.setItem('aastu_user', JSON.stringify(mappedUser));

    if (remember) {
      localStorage.setItem('aastu_remembered_email', email);
    } else {
      localStorage.removeItem('aastu_remembered_email');
    }

    return mappedUser;
  }, []);

  const register = useCallback(async (userData: Record<string, unknown>) => {
    await authService.register(userData);
  }, []);

 const switchRole = useCallback((role: UserRole) => {
  setUser(prev => prev ? { ...prev, role } : null);

  const storage = localStorage.getItem('aastu_user')
    ? localStorage
    : sessionStorage;

  const storedUser = storage.getItem('aastu_user');

  if (storedUser) {
    try {
      const userData = JSON.parse(storedUser);
      userData.role = role;
      storage.setItem('aastu_user', JSON.stringify(userData));
    } catch (e) {
      console.error('Failed to update stored user role:', e);
    }
  }
}, []);


  const refreshUser = useCallback(async () => {
    try {
      const userData = await authService.getMe();
      setUser(userData);
      const storage = localStorage.getItem('aastu_access_token') ? localStorage : sessionStorage;
      storage.setItem('aastu_user', JSON.stringify(userData));
    } catch (error) {
      console.error('Failed to refresh user:', error);
    }
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: !!user,
      isLoading,
      login,
      logout,
      register,
      switchRole,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
