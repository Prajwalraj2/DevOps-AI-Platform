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
import { useService, useCreateService, useUpdateService } from '@/hooks/use-services';

const serviceSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  description: z.string().max(500).optional(),
  type: z.enum(['API', 'WEB', 'DATABASE', 'QUEUE', 'CACHE', 'STORAGE', 'COMPUTE', 'NETWORK', 'OTHER']),
  tier: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
  repository: z.string().url('Must be a valid URL').optional().or(z.literal('')),
  documentation: z.string().url('Must be a valid URL').optional().or(z.literal('')),
});

type ServiceForm = z.infer<typeof serviceSchema>;

interface ServiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serviceId: string | null;
}

export function ServiceDialog({ open, onOpenChange, serviceId }: ServiceDialogProps) {
  const isEditing = !!serviceId;
  const { data: service, isLoading: isLoadingService } = useService(serviceId || '');
  const createService = useCreateService();
  const updateService = useUpdateService();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ServiceForm>({
    resolver: zodResolver(serviceSchema),
    defaultValues: {
      name: '',
      description: '',
      type: 'API',
      tier: 'MEDIUM',
      repository: '',
      documentation: '',
    },
  });

  // Populate form when editing
  useEffect(() => {
    if (service && isEditing) {
      reset({
        name: service.name,
        description: service.description || '',
        type: service.type,
        tier: service.tier,
        repository: service.repository || '',
        documentation: service.documentation || '',
      });
    } else if (!isEditing) {
      reset({
        name: '',
        description: '',
        type: 'API',
        tier: 'MEDIUM',
        repository: '',
        documentation: '',
      });
    }
  }, [service, isEditing, reset]);

  const onSubmit = async (data: ServiceForm) => {
    const cleanData = {
      ...data,
      repository: data.repository || undefined,
      documentation: data.documentation || undefined,
      description: data.description || undefined,
    };

    if (isEditing && serviceId) {
      updateService.mutate(
        { id: serviceId, data: cleanData },
        {
          onSuccess: () => {
            onOpenChange(false);
            reset();
          },
        }
      );
    } else {
      createService.mutate(cleanData, {
        onSuccess: () => {
          onOpenChange(false);
          reset();
        },
      });
    }
  };

  const typeValue = watch('type');
  const tierValue = watch('tier');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Service' : 'Add New Service'}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? 'Update the service details below.'
              : 'Add a new service to your catalog.'}
          </DialogDescription>
        </DialogHeader>

        {isEditing && isLoadingService ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                placeholder="e.g., User Service"
                {...register('name')}
              />
              {errors.name && (
                <p className="text-sm text-destructive">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Brief description of the service..."
                rows={3}
                {...register('description')}
              />
              {errors.description && (
                <p className="text-sm text-destructive">{errors.description.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Type *</Label>
                <Select value={typeValue} onValueChange={(v) => v && setValue('type', v as ServiceForm['type'])}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="API">API</SelectItem>
                    <SelectItem value="WEB">Web</SelectItem>
                    <SelectItem value="DATABASE">Database</SelectItem>
                    <SelectItem value="QUEUE">Queue</SelectItem>
                    <SelectItem value="CACHE">Cache</SelectItem>
                    <SelectItem value="STORAGE">Storage</SelectItem>
                    <SelectItem value="COMPUTE">Compute</SelectItem>
                    <SelectItem value="NETWORK">Network</SelectItem>
                    <SelectItem value="OTHER">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Tier *</Label>
                <Select value={tierValue} onValueChange={(v) => v && setValue('tier', v as ServiceForm['tier'])}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select tier" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CRITICAL">Critical</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                    <SelectItem value="MEDIUM">Medium</SelectItem>
                    <SelectItem value="LOW">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="repository">Repository URL</Label>
              <Input
                id="repository"
                type="url"
                placeholder="https://github.com/org/repo"
                {...register('repository')}
              />
              {errors.repository && (
                <p className="text-sm text-destructive">{errors.repository.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="documentation">Documentation URL</Label>
              <Input
                id="documentation"
                type="url"
                placeholder="https://docs.example.com/service"
                {...register('documentation')}
              />
              {errors.documentation && (
                <p className="text-sm text-destructive">{errors.documentation.message}</p>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || createService.isPending || updateService.isPending}>
                {isSubmitting || createService.isPending || updateService.isPending
                  ? 'Saving...'
                  : isEditing
                  ? 'Update Service'
                  : 'Create Service'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
