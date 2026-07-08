'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { incidentsService } from '@/services/incidents.service';
import type { IncidentFilters, CreateIncidentInput, UpdateIncidentInput } from '@/types/incidents';
import { toast } from 'sonner';

const INCIDENTS_KEY = ['incidents'];

export function useIncidents(filters?: IncidentFilters & { page?: number; limit?: number }) {
  return useQuery({
    queryKey: [...INCIDENTS_KEY, 'list', filters],
    queryFn: () => incidentsService.list(filters),
  });
}

export function useIncident(id: string) {
  return useQuery({
    queryKey: [...INCIDENTS_KEY, id],
    queryFn: () => incidentsService.getById(id),
    enabled: !!id,
  });
}

export function useIncidentStats() {
  return useQuery({
    queryKey: [...INCIDENTS_KEY, 'stats'],
    queryFn: () => incidentsService.getStats(),
    refetchInterval: 60000, // Refresh every minute
  });
}

export function useCreateIncident() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateIncidentInput) => incidentsService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: INCIDENTS_KEY });
      toast.success('Incident created successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create incident');
    },
  });
}

export function useUpdateIncident() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateIncidentInput }) =>
      incidentsService.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: INCIDENTS_KEY });
      queryClient.invalidateQueries({ queryKey: [...INCIDENTS_KEY, id] });
      toast.success('Incident updated successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update incident');
    },
  });
}

export function useAcknowledgeIncident() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => incidentsService.acknowledge(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: INCIDENTS_KEY });
      queryClient.invalidateQueries({ queryKey: [...INCIDENTS_KEY, id] });
      toast.success('Incident acknowledged');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to acknowledge incident');
    },
  });
}

export function useResolveIncident() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, resolution }: { id: string; resolution?: string }) =>
      incidentsService.resolve(id, resolution),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: INCIDENTS_KEY });
      queryClient.invalidateQueries({ queryKey: [...INCIDENTS_KEY, id] });
      toast.success('Incident resolved');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to resolve incident');
    },
  });
}
