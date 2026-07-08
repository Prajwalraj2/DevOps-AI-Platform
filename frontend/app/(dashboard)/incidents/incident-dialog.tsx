'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useIncident, useCreateIncident, useUpdateIncident } from '@/hooks/use-incidents';
import { useServices } from '@/hooks/use-services';

const incidentSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(2000).optional(),
  severity: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
  priority: z.enum(['P1', 'P2', 'P3', 'P4']).optional(),
  serviceId: z.string().optional(),
});

type IncidentForm = z.infer<typeof incidentSchema>;

interface IncidentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  incidentId: string | null;
}

export function IncidentDialog({ open, onOpenChange, incidentId }: IncidentDialogProps) {
  const isEditing = !!incidentId;
  const { data: incident, isLoading: isLoadingIncident } = useIncident(incidentId || '');
  const { data: servicesData } = useServices({ limit: 100 });
  const createIncident = useCreateIncident();
  const updateIncident = useUpdateIncident();

  const services = servicesData?.data || [];

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<IncidentForm>({
    resolver: zodResolver(incidentSchema),
    defaultValues: {
      title: '',
      description: '',
      severity: 'MEDIUM',
      priority: 'P3',
      serviceId: '',
    },
  });

  useEffect(() => {
    if (incident && isEditing) {
      reset({
        title: incident.title,
        description: incident.description || '',
        severity: incident.severity,
        priority: incident.priority,
        serviceId: incident.serviceId || '',
      });
    } else if (!isEditing) {
      reset({
        title: '',
        description: '',
        severity: 'MEDIUM',
        priority: 'P3',
        serviceId: '',
      });
    }
  }, [incident, isEditing, reset]);

  const onSubmit = async (data: IncidentForm) => {
    const cleanData = {
      ...data,
      description: data.description || undefined,
      serviceId: data.serviceId || undefined,
    };

    if (isEditing && incidentId) {
      updateIncident.mutate(
        { id: incidentId, data: cleanData },
        {
          onSuccess: () => {
            onOpenChange(false);
            reset();
          },
        }
      );
    } else {
      createIncident.mutate(cleanData, {
        onSuccess: () => {
          onOpenChange(false);
          reset();
        },
      });
    }
  };

  const severityValue = watch('severity');
  const priorityValue = watch('priority');
  const serviceIdValue = watch('serviceId');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Incident' : 'Report New Incident'}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? 'Update the incident details below.'
              : 'Report a new incident affecting your services.'}
          </DialogDescription>
        </DialogHeader>

        {isEditing && isLoadingIncident ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                placeholder="e.g., API Gateway returning 503 errors"
                {...register('title')}
              />
              {errors.title && (
                <p className="text-sm text-destructive">{errors.title.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Describe the incident, impact, and any initial findings..."
                rows={4}
                {...register('description')}
              />
              {errors.description && (
                <p className="text-sm text-destructive">{errors.description.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Severity *</Label>
                <Select value={severityValue} onValueChange={(v) => v && setValue('severity', v as IncidentForm['severity'])}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select severity" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CRITICAL">Critical</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                    <SelectItem value="MEDIUM">Medium</SelectItem>
                    <SelectItem value="LOW">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Priority</Label>
                <Select value={priorityValue} onValueChange={(v) => v && setValue('priority', v as IncidentForm['priority'])}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="P1">P1 - Critical</SelectItem>
                    <SelectItem value="P2">P2 - High</SelectItem>
                    <SelectItem value="P3">P3 - Medium</SelectItem>
                    <SelectItem value="P4">P4 - Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Affected Service</Label>
              <Select value={serviceIdValue} onValueChange={(v) => setValue('serviceId', v || '')}>
                <SelectTrigger>
                  <SelectValue placeholder="Select service (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None</SelectItem>
                  {services.map((service) => (
                    <SelectItem key={service.id} value={service.id}>
                      {service.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || createIncident.isPending || updateIncident.isPending}>
                {isSubmitting || createIncident.isPending || updateIncident.isPending
                  ? 'Saving...'
                  : isEditing
                  ? 'Update Incident'
                  : 'Report Incident'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
