// Service catalog types

export type ServiceType = 'API' | 'WEB' | 'DATABASE' | 'QUEUE' | 'CACHE' | 'STORAGE' | 'COMPUTE' | 'NETWORK' | 'OTHER';
export type ServiceStatus = 'OPERATIONAL' | 'DEGRADED' | 'PARTIAL_OUTAGE' | 'MAJOR_OUTAGE' | 'MAINTENANCE' | 'UNKNOWN';
export type ServiceTier = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface Service {
  id: string;
  name: string;
  description?: string;
  type: ServiceType;
  status: ServiceStatus;
  tier: ServiceTier;
  workspaceId: string;
  repository?: string;
  documentation?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  
  // Relations
  _count?: {
    incidents: number;
    deployments: number;
  };
}

export interface CreateServiceInput {
  name: string;
  description?: string;
  type: ServiceType;
  tier: ServiceTier;
  repository?: string;
  documentation?: string;
  metadata?: Record<string, unknown>;
}

export interface UpdateServiceInput extends Partial<CreateServiceInput> {
  status?: ServiceStatus;
}

export interface ServiceFilters {
  type?: ServiceType;
  status?: ServiceStatus;
  tier?: ServiceTier;
  search?: string;
}
