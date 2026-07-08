import apiClient from '@/lib/api/client';
import type { ApiResponse, PaginatedResponse } from '@/types/api';
import type { Deployment, CreateDeploymentInput, UpdateDeploymentInput, DeploymentFilters, DeploymentStats } from '@/types/deployments';

export const deploymentsService = {
  async list(params?: DeploymentFilters & { page?: number; limit?: number }): Promise<PaginatedResponse<Deployment>> {
    const response = await apiClient.get<PaginatedResponse<Deployment>>('/deployments', { params });
    return response.data;
  },

  async getById(id: string): Promise<Deployment> {
    const response = await apiClient.get<ApiResponse<Deployment>>(`/deployments/${id}`);
    return response.data.data;
  },

  async create(data: CreateDeploymentInput): Promise<Deployment> {
    const response = await apiClient.post<ApiResponse<Deployment>>('/deployments', data);
    return response.data.data;
  },

  async update(id: string, data: UpdateDeploymentInput): Promise<Deployment> {
    const response = await apiClient.patch<ApiResponse<Deployment>>(`/deployments/${id}`, data);
    return response.data.data;
  },

  async cancel(id: string): Promise<Deployment> {
    const response = await apiClient.post<ApiResponse<Deployment>>(`/deployments/${id}/cancel`);
    return response.data.data;
  },

  async rollback(id: string): Promise<Deployment> {
    const response = await apiClient.post<ApiResponse<Deployment>>(`/deployments/${id}/rollback`);
    return response.data.data;
  },

  async getStats(): Promise<DeploymentStats> {
    const response = await apiClient.get<ApiResponse<DeploymentStats>>('/deployments/stats');
    return response.data.data;
  },
};
