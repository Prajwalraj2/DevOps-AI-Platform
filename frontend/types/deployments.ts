// Deployment types

export type DeploymentStatus = 'PENDING' | 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'ROLLED_BACK';
export type DeploymentType = 'MANUAL' | 'AUTOMATIC' | 'SCHEDULED' | 'ROLLBACK';
export type DeploymentEnvironment = 'DEVELOPMENT' | 'STAGING' | 'UAT' | 'PRODUCTION';

export interface Deployment {
  id: string;
  serviceId: string;
  workspaceId: string;
  environment: DeploymentEnvironment;
  status: DeploymentStatus;
  type: DeploymentType;
  version?: string;
  previousVersion?: string;
  initiatedById: string;
  startedAt?: string;
  completedAt?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;

  // Relations
  service?: {
    id: string;
    name: string;
    type: string;
  };
  initiatedBy?: {
    id: string;
    firstName: string;
    lastName: string;
  };
}

export interface CreateDeploymentInput {
  serviceId: string;
  environment: DeploymentEnvironment;
  type?: DeploymentType;
  version?: string;
  metadata?: Record<string, unknown>;
}

export interface UpdateDeploymentInput {
  status?: DeploymentStatus;
  version?: string;
  startedAt?: string;
  completedAt?: string;
  metadata?: Record<string, unknown>;
}

export interface DeploymentFilters {
  serviceId?: string;
  environment?: DeploymentEnvironment;
  status?: DeploymentStatus;
  type?: DeploymentType;
  search?: string;
}

export interface DeploymentStats {
  total: number;
  successful: number;
  failed: number;
  inProgress: number;
  byEnvironment: {
    development: number;
    staging: number;
    uat: number;
    production: number;
  };
}
