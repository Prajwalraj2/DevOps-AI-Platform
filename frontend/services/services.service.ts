import apiClient from '@/lib/api/client';
import type { ApiResponse, PaginatedResponse } from '@/types/api';
import type { Service, CreateServiceInput, UpdateServiceInput, ServiceFilters } from '@/types/services';

export const servicesService = {
  async list(params?: ServiceFilters & { page?: number; limit?: number }): Promise<PaginatedResponse<Service>> {
    const response = await apiClient.get<PaginatedResponse<Service>>('/services', { params });
    return response.data;
  },

  async getById(id: string): Promise<Service> {
    const response = await apiClient.get<ApiResponse<Service>>(`/services/${id}`);
    return response.data.data;
  },

  async create(data: CreateServiceInput): Promise<Service> {
    const response = await apiClient.post<ApiResponse<Service>>('/services', data);
    return response.data.data;
  },

  async update(id: string, data: UpdateServiceInput): Promise<Service> {
    const response = await apiClient.patch<ApiResponse<Service>>(`/services/${id}`, data);
    return response.data.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/services/${id}`);
  },

  async getHealth(id: string): Promise<{ status: string; latency?: number; lastCheck?: string }> {
    const response = await apiClient.get<ApiResponse<{ status: string; latency?: number; lastCheck?: string }>>(`/services/${id}/health`);
    return response.data.data;
  },
};
