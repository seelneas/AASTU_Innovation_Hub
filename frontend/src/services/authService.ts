import api from '@/lib/api';
import type { AuthResponse, User } from '@/types';
import { ROLE_MAP } from '@/types';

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
  has_password?: boolean;
}

const mapBackendUserToUser = (backendUser: BackendUser): User => ({
  id: backendUser.id,
  name: backendUser.full_name,
  email: backendUser.email,
  role: ROLE_MAP[backendUser.role] || 'innovator',
  isVerified: backendUser.is_verified,
  department: backendUser.department,
  college: backendUser.college,
  phone: backendUser.phone,
  mustChangePassword: backendUser.must_change_password,
  hasPassword: backendUser.has_password ?? true,
});


export const authService = {
  async login(credentials: { email: string; password: string }): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/login', credentials);
    return response.data;
  },

  async register(userData: Record<string, unknown>): Promise<{ success: boolean; message?: string }> {
    const response = await api.post('/auth/register', userData);
    return response.data;
  },

  async logout(refreshToken: string): Promise<void> {
    await api.post('/auth/logout', { refresh_token: refreshToken });
  },

  async verifyEmail(token: string): Promise<any> {
    const response = await api.get(`/auth/verify-email/${token}`);
    return response.data;
  },

  async verifyOTP(email: string, otp: string, purpose = 'email_verification'): Promise<any> {
    const response = await api.post('/auth/verify-otp', { email, otp, purpose });
    return response.data;
  },

  async resendOTP(email: string, purpose = 'email_verification'): Promise<any> {
    const response = await api.post('/auth/resend-otp', { email, purpose });
    return response.data;
  },

  async forgotPassword(email: string): Promise<any> {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data;
  },

  async resetPassword(data: { email: string; otp: string; new_password: string; confirm_password: string }): Promise<any> {
    const response = await api.post('/auth/reset-password', data);
    return response.data;
  },

  async refreshToken(refreshToken: string): Promise<any> {
    const response = await api.post('/auth/refresh-token', { refresh_token: refreshToken });
    return response.data;
  },

  async getMe(): Promise<User> {
    const response = await api.get('/users/me');
    return mapBackendUserToUser(response.data.data);
  },

  async changePassword(data: {
    current_password?: string;
    new_password: string;
    confirm_password: string;
  }): Promise<{ success: boolean; message?: string }> {
    const response = await api.post('/auth/change-password', data);
    return response.data;
  },

  mapBackendUserToUser,

};
