'use client';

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCreateDeployment } from '@/hooks/use-deployments';
import { useServices } from '@/hooks/use-services';

const deploymentSchema = z.object({
  serviceId: z.string().min(1, 'Service is required'),
  environment: z.enum(['DEVELOPMENT', 'STAGING', 'UAT', 'PRODUCTION']),
  version: z.string().optional(),
});

type DeploymentForm = z.infer<typeof deploymentSchema>;

interface DeploymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeploymentDialog({ open, onOpenChange }: DeploymentDialogProps) {
  const { data: servicesData } = useServices({ limit: 100 });
  const createDeployment = useCreateDeployment();

  const services = servicesData?.data || [];

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<DeploymentForm>({
    resolver: zodResolver(deploymentSchema),
    defaultValues: {
      serviceId: '',
      environment: 'DEVELOPMENT',
      version: '',
    },
  });

  const onSubmit = async (data: DeploymentForm) => {
    const cleanData = {
      ...data,
      version: data.version || undefined,
    };

    createDeployment.mutate(cleanData, {
      onSuccess: () => {
        onOpenChange(false);
        reset();
      },
    });
  };

  const serviceIdValue = watch('serviceId');
  const environmentValue = watch('environment');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>New Deployment</DialogTitle>
          <DialogDescription>
            Deploy a service to an environment.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Service *</Label>
            <Select value={serviceIdValue} onValueChange={(v) => setValue('serviceId', v || '')}>
              <SelectTrigger>
                <SelectValue placeholder="Select service" />
              </SelectTrigger>
              <SelectContent>
                {services.map((service) => (
                  <SelectItem key={service.id} value={service.id}>
                    {service.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.serviceId && (
              <p className="text-sm text-destructive">{errors.serviceId.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Environment *</Label>
            <Select value={environmentValue} onValueChange={(v) => v && setValue('environment', v as DeploymentForm['environment'])}>
              <SelectTrigger>
                <SelectValue placeholder="Select environment" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DEVELOPMENT">Development</SelectItem>
                <SelectItem value="STAGING">Staging</SelectItem>
                <SelectItem value="UAT">UAT</SelectItem>
                <SelectItem value="PRODUCTION">Production</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="version">Version (optional)</Label>
            <Input
              id="version"
              placeholder="e.g., v1.2.3 or latest"
              {...register('version')}
            />
            <p className="text-xs text-muted-foreground">
              Leave empty to deploy the latest version
            </p>
          </div>

          {environmentValue === 'PRODUCTION' && (
            <div className="rounded-md bg-yellow-50 dark:bg-yellow-900/20 p-3">
              <p className="text-sm text-yellow-800 dark:text-yellow-200">
                Warning: You are deploying to production. Please ensure all tests have passed.
              </p>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={isSubmitting || createDeployment.isPending}
              variant={environmentValue === 'PRODUCTION' ? 'destructive' : 'default'}
            >
              {isSubmitting || createDeployment.isPending ? 'Deploying...' : 'Deploy'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
