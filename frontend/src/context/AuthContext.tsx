import React, { createContext, useContext, useState, useCallback } from 'react';
import type { User, UserRole } from '@/types';
import { roleUsers } from '@/lib/demo-data';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  switchRole: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem('aastu_user');
    return stored ? JSON.parse(stored) : null;
  });

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    await new Promise(r => setTimeout(r, 800));
    const mockUser: User = {
      id: '1',
      name: 'Abebe Tadesse',
      email,
      role: 'student',
      avatar: '/success-1.jpg',
      department: 'Software Engineering',
      year: '4th Year',
      studentId: 'SE/1234/15',
      phone: '+251911234567'
    };
    setUser(mockUser);
    localStorage.setItem('aastu_user', JSON.stringify(mockUser));
    return true;
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem('aastu_user');
  }, []);

  const switchRole = useCallback((role: UserRole) => {
    const newUser = roleUsers[role];
    if (newUser) {
      setUser(newUser);
      localStorage.setItem('aastu_user', JSON.stringify(newUser));
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, login, logout, switchRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
