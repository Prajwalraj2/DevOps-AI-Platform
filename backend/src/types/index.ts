export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatar?: string;
  role: UserRole;
  status: UserStatus;
  organizationId: string;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
}

export type UserRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING';

export interface Organization {
  id: string;
  name: string;
  plan: OrgPlan;
  createdAt: Date;
  updatedAt: Date;
}

export type OrgPlan = 'FREE' | 'PRO' | 'ENTERPRISE';

export interface Workspace {
  id: string;
  name: string;
  description?: string;
  organizationId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Service {
  id: string;
  name: string;
  description?: string;
  type: ServiceType;
  status: ServiceStatus;
  workspaceId: string;
  tier: ServiceTier;
  repository?: string;
  language?: string;
  framework?: string;
  owner?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type ServiceType = 'API' | 'WEB' | 'BACKEND' | 'DATABASE' | 'QUEUE' | 'CACHE' | 'OTHER';
export type ServiceStatus = 'HEALTHY' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';
export type ServiceTier = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface Incident {
  id: string;
  number: number;
  title: string;
  description?: string;
  severity: Severity;
  status: IncidentStatus;
  serviceId?: string;
  workspaceId: string;
  assigneeId?: string;
  createdById: string;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
  resolution?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type IncidentStatus = 'OPEN' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export interface Deployment {
  id: string;
  serviceId: string;
  workspaceId: string;
  environment: Environment;
  version: string;
  status: DeploymentStatus;
  triggeredBy: DeploymentTrigger;
  deployedById: string;
  startedAt: Date;
  completedAt?: Date;
  commitSha?: string;
  commitMessage?: string;
}

export type Environment = 'DEVELOPMENT' | 'STAGING' | 'PRODUCTION';
export type DeploymentStatus = 'PENDING' | 'IN_PROGRESS' | 'SUCCESS' | 'FAILED' | 'ROLLED_BACK';
export type DeploymentTrigger = 'MANUAL' | 'CI_CD' | 'ROLLBACK' | 'SCHEDULED';

export interface Integration {
  id: string;
  type: IntegrationType;
  name: string;
  status: IntegrationStatus;
  workspaceId: string;
  config?: Record<string, unknown>;
  lastSyncAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type IntegrationType =
  | 'GITHUB' | 'GITLAB' | 'BITBUCKET'
  | 'JIRA' | 'LINEAR'
  | 'SLACK' | 'DISCORD' | 'TEAMS'
  | 'AWS' | 'GCP' | 'AZURE'
  | 'KUBERNETES' | 'DOCKER'
  | 'PROMETHEUS' | 'GRAFANA' | 'DATADOG'
  | 'PAGERDUTY' | 'OPSGENIE'
  | 'TERRAFORM' | 'ANSIBLE'
  | 'JENKINS' | 'CIRCLECI' | 'GITHUB_ACTIONS';

export type IntegrationStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'ERROR';
