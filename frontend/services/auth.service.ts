import apiClient from '@/lib/api/client';
import type { ApiResponse, User, Organization, Workspace, AuthTokens } from '@/types/api';

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  organizationName: string;
}

// Backend response structure (workspace is optional)
export interface LoginResponse {
  user: User;
  organization: Organization;
  workspace?: Workspace;
  tokens: AuthTokens;
}

export interface RegisterResponse extends LoginResponse {}

export const authService = {
  async login(data: LoginInput): Promise<LoginResponse> {
    const response = await apiClient.post<ApiResponse<LoginResponse>>('/auth/login', data);
    return response.data.data;
  },

  async register(data: RegisterInput): Promise<RegisterResponse> {
    const response = await apiClient.post<ApiResponse<RegisterResponse>>('/auth/register', data);
    return response.data.data;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore logout errors
    }
  },

  async refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    const response = await apiClient.post<ApiResponse<{ accessToken: string; refreshToken: string }>>('/auth/refresh', {
      refreshToken,
    });
    return response.data.data;
  },

  async getCurrentUser() {
    const response = await apiClient.get<ApiResponse<{ user: User; organization: Organization; workspace?: Workspace }>>('/auth/me');
    return response.data.data;
  },
};
