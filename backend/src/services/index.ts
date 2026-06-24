// Base service with common patterns
export { BaseService, type PaginationParams, type PaginatedResult, type ServiceContext } from './base.service';

// Authentication & User management
export { authService, AuthService, type RegisterInput, type LoginInput, type AuthTokens, type AuthResult } from './auth.service';
export { userService, UserService, type UserListFilters, type UpdateUserInput, type UserResponse } from './user.service';

// Organization & Workspace
export { organizationService, OrganizationService, type UpdateOrganizationInput, type InviteMemberInput } from './organization.service';
export { workspaceService, WorkspaceService, type CreateWorkspaceInput, type UpdateWorkspaceInput, type AddMemberInput } from './workspace.service';

// Service Catalog
export { serviceCatalogService, ServiceCatalogService, type CreateServiceInput, type UpdateServiceInput, type ServiceFilters } from './service-catalog.service';

// Incident Management
export { incidentService, IncidentService, type CreateIncidentInput, type UpdateIncidentInput, type IncidentFilters, type IncidentTimelineEntry } from './incident.service';

// Alert Management
export { alertService, AlertService, type CreateAlertInput, type UpdateAlertInput, type AlertFilters } from './alert.service';

// Deployment
export { deploymentService, DeploymentService, type CreateDeploymentInput, type DeploymentFilters } from './deployment.service';

// Infrastructure
export { infrastructureService, InfrastructureService, type ResourceFilter, type ResourceSummary, type ClusterInfo } from './infrastructure.service';

// Automation
export { automationService, AutomationService, type CreateAutomationInput, type AutomationTrigger, type AutomationAction, type AutomationCondition, type AutomationFilters } from './automation.service';

// Integration
export { integrationService, IntegrationService, type CreateIntegrationInput, type UpdateIntegrationInput, type IntegrationFilters } from './integration.service';

// AI
export { aiService, AIService, type ChatMessage, type ChatInput, type AnalysisInput, type SuggestionInput } from './ai.service';
