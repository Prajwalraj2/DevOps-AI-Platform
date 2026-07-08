'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deploymentsService } from '@/services/deployments.service';
import type { DeploymentFilters, CreateDeploymentInput } from '@/types/deployments';
import { toast } from 'sonner';

const DEPLOYMENTS_KEY = ['deployments'];

export function useDeployments(filters?: DeploymentFilters & { page?: number; limit?: number }) {
  return useQuery({
    queryKey: [...DEPLOYMENTS_KEY, 'list', filters],
    queryFn: () => deploymentsService.list(filters),
  });
}

export function useDeployment(id: string) {
  return useQuery({
    queryKey: [...DEPLOYMENTS_KEY, id],
    queryFn: () => deploymentsService.getById(id),
    enabled: !!id,
  });
}

export function useDeploymentStats() {
  return useQuery({
    queryKey: [...DEPLOYMENTS_KEY, 'stats'],
    queryFn: () => deploymentsService.getStats(),
    refetchInterval: 60000, // Refresh every minute
  });
}

export function useCreateDeployment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateDeploymentInput) => deploymentsService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DEPLOYMENTS_KEY });
      toast.success('Deployment initiated');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create deployment');
    },
  });
}

export function useCancelDeployment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deploymentsService.cancel(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: DEPLOYMENTS_KEY });
      queryClient.invalidateQueries({ queryKey: [...DEPLOYMENTS_KEY, id] });
      toast.success('Deployment cancelled');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to cancel deployment');
    },
  });
}

export function useRollbackDeployment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deploymentsService.rollback(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: DEPLOYMENTS_KEY });
      queryClient.invalidateQueries({ queryKey: [...DEPLOYMENTS_KEY, id] });
      toast.success('Rollback initiated');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to rollback deployment');
    },
  });
}
