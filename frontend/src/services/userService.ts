import api from '@/lib/api';
import type { User } from '@/types';
import { ROLE_MAP, REVERSE_ROLE_MAP } from '@/types';

const mapBackendUserToUser = (backendUser: any): User => ({
  id: backendUser.id,
  name: backendUser.full_name,
  email: backendUser.email,
  role: ROLE_MAP[backendUser.role] || 'innovator',
  isVerified: backendUser.is_verified,
  department: backendUser.department,
  college: backendUser.college,
  phone: backendUser.phone,
});

export const userService = {
  async getAllUsers(): Promise<User[]> {
    const response = await api.get('/users');
    return response.data.data.map(mapBackendUserToUser);
  },

  async createUser(userData: Partial<User> & { password?: string }): Promise<User> {
    // Map frontend role to backend code
    const payload = {
      ...userData,
      full_name: userData.name,
      role: userData.role ? REVERSE_ROLE_MAP[userData.role] : 'STU'
    };
    const response = await api.post('/users', payload);
    return mapBackendUserToUser(response.data.data);
  }
};
