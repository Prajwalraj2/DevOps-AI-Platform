'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { servicesService } from '@/services/services.service';
import type { ServiceFilters, CreateServiceInput, UpdateServiceInput } from '@/types/services';
import { toast } from 'sonner';

const SERVICES_KEY = ['services'];

export function useServices(filters?: ServiceFilters & { page?: number; limit?: number }) {
  return useQuery({
    queryKey: [...SERVICES_KEY, 'list', filters],
    queryFn: () => servicesService.list(filters),
  });
}

export function useService(id: string) {
  return useQuery({
    queryKey: [...SERVICES_KEY, id],
    queryFn: () => servicesService.getById(id),
    enabled: !!id,
  });
}

export function useServiceHealth(id: string, enabled = true) {
  return useQuery({
    queryKey: [...SERVICES_KEY, id, 'health'],
    queryFn: () => servicesService.getHealth(id),
    enabled: !!id && enabled,
    refetchInterval: 30000, // Refresh every 30 seconds
  });
}

export function useCreateService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateServiceInput) => servicesService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SERVICES_KEY });
      toast.success('Service created successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create service');
    },
  });
}

export function useUpdateService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateServiceInput }) =>
      servicesService.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: SERVICES_KEY });
      queryClient.invalidateQueries({ queryKey: [...SERVICES_KEY, id] });
      toast.success('Service updated successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update service');
    },
  });
}

export function useDeleteService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => servicesService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SERVICES_KEY });
      toast.success('Service deleted successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete service');
    },
  });
}
