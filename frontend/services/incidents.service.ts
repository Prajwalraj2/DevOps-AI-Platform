import apiClient from '@/lib/api/client';
import type { ApiResponse, PaginatedResponse } from '@/types/api';
import type { Incident, CreateIncidentInput, UpdateIncidentInput, IncidentFilters, IncidentStats } from '@/types/incidents';

export const incidentsService = {
  async list(params?: IncidentFilters & { page?: number; limit?: number }): Promise<PaginatedResponse<Incident>> {
    const response = await apiClient.get<PaginatedResponse<Incident>>('/incidents', { params });
    return response.data;
  },

  async getById(id: string): Promise<Incident> {
    const response = await apiClient.get<ApiResponse<Incident>>(`/incidents/${id}`);
    return response.data.data;
  },

  async create(data: CreateIncidentInput): Promise<Incident> {
    const response = await apiClient.post<ApiResponse<Incident>>('/incidents', data);
    return response.data.data;
  },

  async update(id: string, data: UpdateIncidentInput): Promise<Incident> {
    const response = await apiClient.patch<ApiResponse<Incident>>(`/incidents/${id}`, data);
    return response.data.data;
  },

  async acknowledge(id: string): Promise<Incident> {
    const response = await apiClient.post<ApiResponse<Incident>>(`/incidents/${id}/acknowledge`);
    return response.data.data;
  },

  async resolve(id: string, resolution?: string): Promise<Incident> {
    const response = await apiClient.post<ApiResponse<Incident>>(`/incidents/${id}/resolve`, { resolution });
    return response.data.data;
  },

  async getStats(): Promise<IncidentStats> {
    const response = await apiClient.get<ApiResponse<IncidentStats>>('/incidents/stats');
    return response.data.data;
  },
};
