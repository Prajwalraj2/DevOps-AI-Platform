import apiClient from '@/lib/api/client';
import type { ApiResponse, PaginatedResponse, Workspace } from '@/types/api';

export const workspaceService = {
  async list(): Promise<PaginatedResponse<Workspace>> {
    const response = await apiClient.get<PaginatedResponse<Workspace>>('/workspaces');
    return response.data;
  },

  async getById(id: string): Promise<Workspace> {
    const response = await apiClient.get<ApiResponse<Workspace>>(`/workspaces/${id}`);
    return response.data.data;
  },

  async create(data: { name: string; description?: string }): Promise<Workspace> {
    const response = await apiClient.post<ApiResponse<Workspace>>('/workspaces', data);
    return response.data.data;
  },
};
