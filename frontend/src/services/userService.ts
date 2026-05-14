import api from '@/lib/api';
import type { User, UserRole } from '@/types';
import { ROLE_MAP, REVERSE_ROLE_MAP } from '@/types';

// Interface for backend user representation
interface BackendUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_verified: boolean;
  department?: string;
  college?: string;
  phone?: string;
  must_change_password?: boolean;
  is_active?: boolean;
  last_login_at?: string | null;
}

const mapBackendUserToUser = (backendUser: BackendUser): User => ({
  id: backendUser.id,
  name: backendUser.full_name,
  email: backendUser.email,
  role: ROLE_MAP[backendUser.role] || 'innovator',
  isVerified: backendUser.is_verified,
  isActive: backendUser.is_active ?? true,
  mustChangePassword: backendUser.must_change_password ?? false,
  lastLoginAt: backendUser.last_login_at ?? null,
  department: backendUser.department,
  college: backendUser.college,
  phone: backendUser.phone,
});

export const userService = {
  async getAllUsers(): Promise<User[]> {
    const response = await api.get('/users');
    return response.data.data.map(mapBackendUserToUser);
  },

  async updateMe(data: { full_name?: string; phone?: string }): Promise<User> {
    const response = await api.put('/users/me', data);
    return mapBackendUserToUser(response.data.data);
  },

  async createUser(userData: Partial<User> & { password?: string }): Promise<User> {
    const payload = {
      ...userData,
      full_name: userData.name,
      role: userData.role ? REVERSE_ROLE_MAP[userData.role] : 'STU'
    };
    const response = await api.post('/users', payload);
    return mapBackendUserToUser(response.data.data);
  },

  async updateUser(id: string, data: {
    name?: string;
    role?: UserRole;
    college?: string;
    department?: string;
    phone?: string;
    isActive?: boolean;
    resetPassword?: boolean;
    password?: string;
  }): Promise<User> {
    const payload: Record<string, unknown> = {
      full_name: data.name,
      role: data.role ? REVERSE_ROLE_MAP[data.role as UserRole] : undefined,
      college: data.college,
      department: data.department,
      phone: data.phone,
      is_active: data.isActive,
      reset_password: data.resetPassword,
      password: data.password,
    };
    const response = await api.put(`/users/${id}`, payload);
    return mapBackendUserToUser(response.data.data);
  }
};
