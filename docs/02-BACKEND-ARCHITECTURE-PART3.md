# Backend Architecture - Part 3: Database Schema

## 7. Database Schema

### Database Design Principles

1. **Multi-tenancy**: `organization_id` in all tables
2. **Soft Deletes**: `deleted_at` for recoverable deletes
3. **Audit Trail**: `created_at`, `updated_at`, `created_by`, `updated_by`
4. **UUID Primary Keys**: For distributed systems, security
5. **Proper Indexing**: Based on query patterns
6. **Normalization**: 3NF with strategic denormalization

---

### Complete Prisma Schema

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ============================================================================
// ENUMS
// ============================================================================

enum UserStatus {
  ACTIVE
  INACTIVE
  SUSPENDED
  PENDING_VERIFICATION
}

enum OrganizationPlan {
  FREE
  STARTER
  PROFESSIONAL
  ENTERPRISE
}

enum MemberRole {
  OWNER
  ADMIN
  MEMBER
  VIEWER
}

enum WorkspaceRole {
  ADMIN
  OPERATOR
  DEVELOPER
  VIEWER
}

enum IntegrationType {
  CLOUD_PROVIDER
  KUBERNETES
  SOURCE_CONTROL
  CI_CD
  OBSERVABILITY
  INCIDENT_MANAGEMENT
  COMMUNICATION
  SECURITY
  IaC
}

enum IntegrationStatus {
  CONNECTED
  DISCONNECTED
  ERROR
  SYNCING
}

enum ServiceHealthStatus {
  HEALTHY
  DEGRADED
  UNHEALTHY
  UNKNOWN
}

enum IncidentSeverity {
  CRITICAL
  HIGH
  MEDIUM
  LOW
}

enum IncidentStatus {
  TRIGGERED
  ACKNOWLEDGED
  INVESTIGATING
  IDENTIFIED
  MONITORING
  RESOLVED
}

enum DeploymentStatus {
  PENDING
  QUEUED
  IN_PROGRESS
  SUCCESS
  FAILED
  CANCELLED
  ROLLED_BACK
}

enum AutomationTriggerType {
  MANUAL
  SCHEDULED
  EVENT
  WEBHOOK
  AI_RECOMMENDATION
}

enum AutomationStatus {
  ACTIVE
  INACTIVE
  DRAFT
}

enum ExecutionStatus {
  PENDING
  RUNNING
  WAITING_APPROVAL
  SUCCESS
  FAILED
  CANCELLED
  TIMED_OUT
}

enum AlertSeverity {
  CRITICAL
  WARNING
  INFO
}

enum AlertStatus {
  FIRING
  ACKNOWLEDGED
  SILENCED
  RESOLVED
}

enum NotificationChannel {
  EMAIL
  SLACK
  TEAMS
  PAGERDUTY
  WEBHOOK
  IN_APP
}

// ============================================================================
// CORE TABLES
// ============================================================================

model User {
  id                  String       @id @default(uuid())
  email               String       @unique
  passwordHash        String?      @map("password_hash")
  firstName           String       @map("first_name")
  lastName            String       @map("last_name")
  avatarUrl           String?      @map("avatar_url")
  status              UserStatus   @default(PENDING_VERIFICATION)
  emailVerified       Boolean      @default(false) @map("email_verified")
  emailVerifiedAt     DateTime?    @map("email_verified_at")
  mfaEnabled          Boolean      @default(false) @map("mfa_enabled")
  mfaSecret           String?      @map("mfa_secret")
  lastLoginAt         DateTime?    @map("last_login_at")
  lastLoginIp         String?      @map("last_login_ip")
  timezone            String       @default("UTC")
  locale              String       @default("en")
  
  createdAt           DateTime     @default(now()) @map("created_at")
  updatedAt           DateTime     @updatedAt @map("updated_at")
  deletedAt           DateTime?    @map("deleted_at")
  
  // Relations
  organizationMembers OrganizationMember[]
  workspaceMembers    WorkspaceMember[]
  apiKeys             ApiKey[]
  sessions            Session[]
  preferences         UserPreference?
  notifications       Notification[]
  createdIncidents    Incident[]   @relation("IncidentCreatedBy")
  assignedIncidents   Incident[]   @relation("IncidentAssignedTo")
  auditLogs           AuditLog[]
  
  @@index([email])
  @@index([status])
  @@index([deletedAt])
  @@map("users")
}

model UserPreference {
  id                  String    @id @default(uuid())
  userId              String    @unique @map("user_id")
  theme               String    @default("system")
  dashboardLayout     Json?     @map("dashboard_layout")
  notificationEmail   Boolean   @default(true) @map("notification_email")
  notificationSlack   Boolean   @default(true) @map("notification_slack")
  notificationInApp   Boolean   @default(true) @map("notification_in_app")
  digestFrequency     String    @default("daily") @map("digest_frequency")
  
  createdAt           DateTime  @default(now()) @map("created_at")
  updatedAt           DateTime  @updatedAt @map("updated_at")
  
  user                User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  @@map("user_preferences")
}

model Session {
  id                  String    @id @default(uuid())
  userId              String    @map("user_id")
  token               String    @unique
  refreshToken        String    @unique @map("refresh_token")
  userAgent           String?   @map("user_agent")
  ipAddress           String?   @map("ip_address")
  expiresAt           DateTime  @map("expires_at")
  
  createdAt           DateTime  @default(now()) @map("created_at")
  updatedAt           DateTime  @updatedAt @map("updated_at")
  
  user                User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  @@index([userId])
  @@index([token])
  @@index([expiresAt])
  @@map("sessions")
}

model ApiKey {
  id                  String    @id @default(uuid())
  userId              String    @map("user_id")
  organizationId      String    @map("organization_id")
  name                String
  keyHash             String    @unique @map("key_hash")
  keyPrefix           String    @map("key_prefix")
  scopes              String[]  @default([])
  lastUsedAt          DateTime? @map("last_used_at")
  expiresAt           DateTime? @map("expires_at")
  
  createdAt           DateTime  @default(now()) @map("created_at")
  updatedAt           DateTime  @updatedAt @map("updated_at")
  revokedAt           DateTime? @map("revoked_at")
  
  user                User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  organization        Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  
  @@index([keyHash])
  @@index([userId])
  @@index([organizationId])
  @@map("api_keys")
}

// ============================================================================
// ORGANIZATION & WORKSPACE
// ============================================================================

model Organization {
  id                  String           @id @default(uuid())
  name                String
  slug                String           @unique
  logoUrl             String?          @map("logo_url")
  plan                OrganizationPlan @default(FREE)
  planExpiresAt       DateTime?        @map("plan_expires_at")
  
  // Settings
  ssoEnabled          Boolean          @default(false) @map("sso_enabled")
  ssoProvider         String?          @map("sso_provider")
  ssoConfig           Json?            @map("sso_config")
  allowedDomains      String[]         @default([]) @map("allowed_domains")
  
  // Billing
  billingEmail        String?          @map("billing_email")
  stripeCustomerId    String?          @map("stripe_customer_id")
  
  createdAt           DateTime         @default(now()) @map("created_at")
  updatedAt           DateTime         @updatedAt @map("updated_at")
  deletedAt           DateTime?        @map("deleted_at")
  
  // Relations
  members             OrganizationMember[]
  workspaces          Workspace[]
  integrations        Integration[]
  apiKeys             ApiKey[]
  invites             OrganizationInvite[]
  auditLogs           AuditLog[]
  services            Service[]
  incidents           Incident[]
  deployments         Deployment[]
  automations         Automation[]
  alerts              Alert[]
  costBudgets         CostBudget[]
  
  @@index([slug])
  @@index([deletedAt])
  @@map("organizations")
}

model OrganizationMember {
  id                  String      @id @default(uuid())
  organizationId      String      @map("organization_id")
  userId              String      @map("user_id")
  role                MemberRole  @default(MEMBER)
  
  createdAt           DateTime    @default(now()) @map("created_at")
  updatedAt           DateTime    @updatedAt @map("updated_at")
  
  organization        Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  user                User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  @@unique([organizationId, userId])
  @@index([organizationId])
  @@index([userId])
  @@map("organization_members")
}

model OrganizationInvite {
  id                  String      @id @default(uuid())
  organizationId      String      @map("organization_id")
  email               String
  role                MemberRole  @default(MEMBER)
  token               String      @unique
  invitedById         String      @map("invited_by_id")
  expiresAt           DateTime    @map("expires_at")
  acceptedAt          DateTime?   @map("accepted_at")
  
  createdAt           DateTime    @default(now()) @map("created_at")
  
  organization        Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  
  @@index([token])
  @@index([organizationId])
  @@index([email])
  @@map("organization_invites")
}

model Workspace {
  id                  String      @id @default(uuid())
  organizationId      String      @map("organization_id")
  name                String
  slug                String
  description         String?
  color               String      @default("#6366f1")
  
  createdAt           DateTime    @default(now()) @map("created_at")
  updatedAt           DateTime    @updatedAt @map("updated_at")
  deletedAt           DateTime?   @map("deleted_at")
  
  // Relations
  organization        Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  members             WorkspaceMember[]
  services            Service[]
  incidents           Incident[]
  deployments         Deployment[]
  automations         Automation[]
  
  @@unique([organizationId, slug])
  @@index([organizationId])
  @@index([deletedAt])
  @@map("workspaces")
}

model WorkspaceMember {
  id                  String        @id @default(uuid())
  workspaceId         String        @map("workspace_id")
  userId              String        @map("user_id")
  role                WorkspaceRole @default(VIEWER)
  
  createdAt           DateTime      @default(now()) @map("created_at")
  updatedAt           DateTime      @updatedAt @map("updated_at")
  
  workspace           Workspace     @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  user                User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  @@unique([workspaceId, userId])
  @@index([workspaceId])
  @@index([userId])
  @@map("workspace_members")
}

// ============================================================================
// INTEGRATIONS
// ============================================================================

model Integration {
  id                  String            @id @default(uuid())
  organizationId      String            @map("organization_id")
  name                String
  type                IntegrationType
  provider            String            // e.g., "aws", "github", "datadog"
  status              IntegrationStatus @default(DISCONNECTED)
  
  // Configuration (encrypted)
  config              Json              @default("{}")
  credentialId        String?           @map("credential_id")
  
  // Sync State
  lastSyncAt          DateTime?         @map("last_sync_at")
  lastSyncError       String?           @map("last_sync_error")
  syncEnabled         Boolean           @default(true) @map("sync_enabled")
  
  // Metadata
  metadata            Json              @default("{}")
  
  createdAt           DateTime          @default(now()) @map("created_at")
  updatedAt           DateTime          @updatedAt @map("updated_at")
  deletedAt           DateTime?         @map("deleted_at")
  createdById         String?           @map("created_by_id")
  
  // Relations
  organization        Organization      @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  credential          IntegrationCredential? @relation(fields: [credentialId], references: [id])
  clusters            Cluster[]
  services            Service[]
  pipelines           Pipeline[]
  
  @@index([organizationId])
  @@index([type])
  @@index([provider])
  @@index([status])
  @@map("integrations")
}

model IntegrationCredential {
  id                  String        @id @default(uuid())
  organizationId      String        @map("organization_id")
  name                String
  type                String        // e.g., "oauth", "api_key", "iam_role"
  
  // Encrypted credential data
  encryptedData       String        @map("encrypted_data")
  
  // OAuth specific
  accessToken         String?       @map("access_token")
  refreshToken        String?       @map("refresh_token")
  tokenExpiresAt      DateTime?     @map("token_expires_at")
  
  createdAt           DateTime      @default(now()) @map("created_at")
  updatedAt           DateTime      @updatedAt @map("updated_at")
  
  integrations        Integration[]
  
  @@index([organizationId])
  @@map("integration_credentials")
}

// ============================================================================
// INFRASTRUCTURE
// ============================================================================

model Cluster {
  id                  String            @id @default(uuid())
  organizationId      String            @map("organization_id")
  integrationId       String            @map("integration_id")
  name                String
  provider            String            // e.g., "eks", "gke", "aks", "self-hosted"
  region              String?
  version             String?
  
  // Agent Info
  agentId             String?           @unique @map("agent_id")
  agentVersion        String?           @map("agent_version")
  agentLastSeenAt     DateTime?         @map("agent_last_seen_at")
  agentStatus         String            @default("disconnected") @map("agent_status")
  
  // Cluster Stats
  nodeCount           Int               @default(0) @map("node_count")
  namespaceCount      Int               @default(0) @map("namespace_count")
  podCount            Int               @default(0) @map("pod_count")
  
  metadata            Json              @default("{}")
  
  createdAt           DateTime          @default(now()) @map("created_at")
  updatedAt           DateTime          @updatedAt @map("updated_at")
  deletedAt           DateTime?         @map("deleted_at")
  
  integration         Integration       @relation(fields: [integrationId], references: [id], onDelete: Cascade)
  namespaces          Namespace[]
  services            Service[]
  
  @@index([organizationId])
  @@index([agentId])
  @@map("clusters")
}

model Namespace {
  id                  String    @id @default(uuid())
  clusterId           String    @map("cluster_id")
  name                String
  labels              Json      @default("{}")
  annotations         Json      @default("{}")
  
  createdAt           DateTime  @default(now()) @map("created_at")
  updatedAt           DateTime  @updatedAt @map("updated_at")
  
  cluster             Cluster   @relation(fields: [clusterId], references: [id], onDelete: Cascade)
  services            Service[]
  
  @@unique([clusterId, name])
  @@index([clusterId])
  @@map("namespaces")
}

model CloudResource {
  id                  String    @id @default(uuid())
  organizationId      String    @map("organization_id")
  integrationId       String    @map("integration_id")
  
  resourceId          String    @map("resource_id")
  resourceType        String    @map("resource_type")
  provider            String
  region              String?
  name                String?
  status              String?
  
  tags                Json      @default("{}")
  metadata            Json      @default("{}")
  
  // Cost
  hourlyCost          Decimal?  @map("hourly_cost") @db.Decimal(10, 4)
  monthlyCost         Decimal?  @map("monthly_cost") @db.Decimal(10, 2)
  
  createdAt           DateTime  @default(now()) @map("created_at")
  updatedAt           DateTime  @updatedAt @map("updated_at")
  deletedAt           DateTime? @map("deleted_at")
  
  @@unique([integrationId, resourceId])
  @@index([organizationId])
  @@index([resourceType])
  @@index([provider])
  @@map("cloud_resources")
}

// ============================================================================
// SERVICE CATALOG
// ============================================================================

model Service {
  id                  String              @id @default(uuid())
  organizationId      String              @map("organization_id")
  workspaceId         String?             @map("workspace_id")
  
  name                String
  slug                String
  description         String?
  
  // Classification
  tier                String              @default("tier-3") // tier-1, tier-2, tier-3
  lifecycle           String              @default("production") // production, staging, development, deprecated
  
  // Health
  healthStatus        ServiceHealthStatus @default(UNKNOWN) @map("health_status")
  healthCheckedAt     DateTime?           @map("health_checked_at")
  
  // Links
  repositoryUrl       String?             @map("repository_url")
  documentationUrl    String?             @map("documentation_url")
  dashboardUrl        String?             @map("dashboard_url")
  
  // Relations to infrastructure
  clusterId           String?             @map("cluster_id")
  namespaceId         String?             @map("namespace_id")
  integrationId       String?             @map("integration_id")
  
  // Kubernetes metadata
  k8sKind             String?             @map("k8s_kind")
  k8sName             String?             @map("k8s_name")
  
  metadata            Json                @default("{}")
  tags                String[]            @default([])
  
  createdAt           DateTime            @default(now()) @map("created_at")
  updatedAt           DateTime            @updatedAt @map("updated_at")
  deletedAt           DateTime?           @map("deleted_at")
  
  // Relations
  organization        Organization        @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  workspace           Workspace?          @relation(fields: [workspaceId], references: [id])
  cluster             Cluster?            @relation(fields: [clusterId], references: [id])
  namespace           Namespace?          @relation(fields: [namespaceId], references: [id])
  integration         Integration?        @relation(fields: [integrationId], references: [id])
  
  owners              ServiceOwner[]
  dependencies        ServiceDependency[] @relation("ServiceDependencies")
  dependents          ServiceDependency[] @relation("ServiceDependents")
  incidents           IncidentService[]
  deployments         Deployment[]
  slos                ServiceSLO[]
  
  @@unique([organizationId, slug])
  @@index([organizationId])
  @@index([workspaceId])
  @@index([healthStatus])
  @@map("services")
}

model ServiceOwner {
  id                  String    @id @default(uuid())
  serviceId           String    @map("service_id")
  userId              String?   @map("user_id")
  teamName            String?   @map("team_name")
  role                String    @default("owner") // owner, maintainer, oncall
  
  createdAt           DateTime  @default(now()) @map("created_at")
  
  service             Service   @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  
  @@index([serviceId])
  @@map("service_owners")
}

model ServiceDependency {
  id                  String    @id @default(uuid())
  serviceId           String    @map("service_id")
  dependsOnId         String    @map("depends_on_id")
  dependencyType      String    @default("runtime") @map("dependency_type") // runtime, build, data
  
  createdAt           DateTime  @default(now()) @map("created_at")
  
  service             Service   @relation("ServiceDependencies", fields: [serviceId], references: [id], onDelete: Cascade)
  dependsOn           Service   @relation("ServiceDependents", fields: [dependsOnId], references: [id], onDelete: Cascade)
  
  @@unique([serviceId, dependsOnId])
  @@map("service_dependencies")
}

model ServiceSLO {
  id                  String    @id @default(uuid())
  serviceId           String    @map("service_id")
  name                String
  description         String?
  
  sliType             String    @map("sli_type") // availability, latency, error_rate, throughput
  target              Decimal   @db.Decimal(5, 2) // e.g., 99.9
  window              String    // rolling_7d, rolling_30d, calendar_month
  
  // Current status
  currentValue        Decimal?  @map("current_value") @db.Decimal(5, 2)
  errorBudgetRemaining Decimal? @map("error_budget_remaining") @db.Decimal(5, 2)
  status              String    @default("unknown") // met, at_risk, breached, unknown
  
  createdAt           DateTime  @default(now()) @map("created_at")
  updatedAt           DateTime  @updatedAt @map("updated_at")
  
  service             Service   @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  
  @@index([serviceId])
  @@map("service_slos")
}

// ============================================================================
// INCIDENTS
// ============================================================================

model Incident {
  id                  String           @id @default(uuid())
  organizationId      String           @map("organization_id")
  workspaceId         String?          @map("workspace_id")
  
  // Core fields
  number              Int              // Sequential incident number
  title               String
  summary             String?
  severity            IncidentSeverity @default(MEDIUM)
  status              IncidentStatus   @default(TRIGGERED)
  
  // Timing
  triggeredAt         DateTime         @default(now()) @map("triggered_at")
  acknowledgedAt      DateTime?        @map("acknowledged_at")
  resolvedAt          DateTime?        @map("resolved_at")
  
  // Ownership
  createdById         String?          @map("created_by_id")
  assignedToId        String?          @map("assigned_to_id")
  
  // External references
  externalId          String?          @map("external_id")
  externalUrl         String?          @map("external_url")
  source              String           @default("manual") // manual, alert, integration
  
  // Root cause
  rootCause           String?          @map("root_cause")
  rootCauseGeneratedAt DateTime?       @map("root_cause_generated_at")
  
  // Impact
  impactDescription   String?          @map("impact_description")
  customersAffected   Int?             @map("customers_affected")
  
  metadata            Json             @default("{}")
  tags                String[]         @default([])
  
  createdAt           DateTime         @default(now()) @map("created_at")
  updatedAt           DateTime         @updatedAt @map("updated_at")
  
  // Relations
  organization        Organization     @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  workspace           Workspace?       @relation(fields: [workspaceId], references: [id])
  createdBy           User?            @relation("IncidentCreatedBy", fields: [createdById], references: [id])
  assignedTo          User?            @relation("IncidentAssignedTo", fields: [assignedToId], references: [id])
  
  services            IncidentService[]
  timeline            IncidentTimeline[]
  updates             IncidentUpdate[]
  postmortem          Postmortem?
  relatedAlerts       Alert[]
  
  @@unique([organizationId, number])
  @@index([organizationId])
  @@index([workspaceId])
  @@index([status])
  @@index([severity])
  @@index([triggeredAt])
  @@map("incidents")
}

model IncidentService {
  id                  String    @id @default(uuid())
  incidentId          String    @map("incident_id")
  serviceId           String    @map("service_id")
  
  createdAt           DateTime  @default(now()) @map("created_at")
  
  incident            Incident  @relation(fields: [incidentId], references: [id], onDelete: Cascade)
  service             Service   @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  
  @@unique([incidentId, serviceId])
  @@map("incident_services")
}

model IncidentTimeline {
  id                  String    @id @default(uuid())
  incidentId          String    @map("incident_id")
  
  timestamp           DateTime  @default(now())
  type                String    // status_change, action, note, alert, deployment
  content             String
  userId              String?   @map("user_id")
  metadata            Json      @default("{}")
  
  createdAt           DateTime  @default(now()) @map("created_at")
  
  incident            Incident  @relation(fields: [incidentId], references: [id], onDelete: Cascade)
  
  @@index([incidentId])
  @@index([timestamp])
  @@map("incident_timeline")
}

model IncidentUpdate {
  id                  String    @id @default(uuid())
  incidentId          String    @map("incident_id")
  
  message             String
  status              IncidentStatus
  userId              String?   @map("user_id")
  isPublic            Boolean   @default(false) @map("is_public")
  
  createdAt           DateTime  @default(now()) @map("created_at")
  
  incident            Incident  @relation(fields: [incidentId], references: [id], onDelete: Cascade)
  
  @@index([incidentId])
  @@map("incident_updates")
}

model Postmortem {
  id                  String    @id @default(uuid())
  incidentId          String    @unique @map("incident_id")
  
  summary             String?
  impact              String?
  rootCause           String?   @map("root_cause")
  timeline            String?
  lessonsLearned      String?   @map("lessons_learned")
  actionItems         Json      @default("[]") @map("action_items")
  
  status              String    @default("draft") // draft, review, published
  publishedAt         DateTime? @map("published_at")
  
  createdAt           DateTime  @default(now()) @map("created_at")
  updatedAt           DateTime  @updatedAt @map("updated_at")
  
  incident            Incident  @relation(fields: [incidentId], references: [id], onDelete: Cascade)
  
  @@map("postmortems")
}

// ============================================================================
// ALERTS
// ============================================================================

model Alert {
  id                  String        @id @default(uuid())
  organizationId      String        @map("organization_id")
  
  name                String
  severity            AlertSeverity @default(WARNING)
  status              AlertStatus   @default(FIRING)
  
  source              String        // integration provider
  externalId          String?       @map("external_id")
  
  // Alert details
  message             String?
  description         String?
  labels              Json          @default("{}")
  annotations         Json          @default("{}")
  
  // Timing
  firedAt             DateTime      @default(now()) @map("fired_at")
  acknowledgedAt      DateTime?     @map("acknowledged_at")
  resolvedAt          DateTime?     @map("resolved_at")
  silencedUntil       DateTime?     @map("silenced_until")
  
  // Relations
  incidentId          String?       @map("incident_id")
  serviceId           String?       @map("service_id")
  
  createdAt           DateTime      @default(now()) @map("created_at")
  updatedAt           DateTime      @updatedAt @map("updated_at")
  
  organization        Organization  @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  incident            Incident?     @relation(fields: [incidentId], references: [id])
  
  @@index([organizationId])
  @@index([status])
  @@index([firedAt])
  @@map("alerts")
}

// ============================================================================
// DEPLOYMENTS
// ============================================================================

model Pipeline {
  id                  String        @id @default(uuid())
  organizationId      String        @map("organization_id")
  integrationId       String        @map("integration_id")
  
  name                String
  externalId          String        @map("external_id")
  repositoryUrl       String?       @map("repository_url")
  defaultBranch       String?       @map("default_branch")
  
  metadata            Json          @default("{}")
  
  createdAt           DateTime      @default(now()) @map("created_at")
  updatedAt           DateTime      @updatedAt @map("updated_at")
  
  integration         Integration   @relation(fields: [integrationId], references: [id], onDelete: Cascade)
  deployments         Deployment[]
  
  @@unique([integrationId, externalId])
  @@index([organizationId])
  @@map("pipelines")
}

model Deployment {
  id                  String           @id @default(uuid())
  organizationId      String           @map("organization_id")
  workspaceId         String?          @map("workspace_id")
  serviceId           String?          @map("service_id")
  pipelineId          String?          @map("pipeline_id")
  
  // Deployment info
  version             String?
  commitSha           String?          @map("commit_sha")
  commitMessage       String?          @map("commit_message")
  branch              String?
  environment         String           @default("production")
  
  status              DeploymentStatus @default(PENDING)
  
  // Timing
  startedAt           DateTime?        @map("started_at")
  completedAt         DateTime?        @map("completed_at")
  
  // Metrics
  duration            Int?             // in seconds
  changesCount        Int?             @map("changes_count")
  
  // Rollback
  isRollback          Boolean          @default(false) @map("is_rollback")
  rollbackFromId      String?          @map("rollback_from_id")
  
  // Triggered by
  triggeredById       String?          @map("triggered_by_id")
  triggerType         String           @default("manual") @map("trigger_type")
  
  // Risk
  riskScore           Int?             @map("risk_score")
  riskFactors         Json?            @map("risk_factors")
  
  metadata            Json             @default("{}")
  logs                String?
  
  createdAt           DateTime         @default(now()) @map("created_at")
  updatedAt           DateTime         @updatedAt @map("updated_at")
  
  organization        Organization     @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  workspace           Workspace?       @relation(fields: [workspaceId], references: [id])
  service             Service?         @relation(fields: [serviceId], references: [id])
  pipeline            Pipeline?        @relation(fields: [pipelineId], references: [id])
  
  @@index([organizationId])
  @@index([serviceId])
  @@index([status])
  @@index([startedAt])
  @@map("deployments")
}

// ============================================================================
// AUTOMATIONS
// ============================================================================

model Automation {
  id                  String              @id @default(uuid())
  organizationId      String              @map("organization_id")
  workspaceId         String?             @map("workspace_id")
  
  name                String
  description         String?
  type                String              // runbook, workflow, scheduled
  status              AutomationStatus    @default(DRAFT)
  
  // Trigger configuration
  triggerType         AutomationTriggerType @default(MANUAL) @map("trigger_type")
  triggerConfig       Json                @default("{}") @map("trigger_config")
  
  // Steps/Actions
  steps               Json                @default("[]")
  
  // Schedule (if scheduled)
  cronExpression      String?             @map("cron_expression")
  timezone            String              @default("UTC")
  
  // Settings
  timeout             Int                 @default(3600) // seconds
  retryCount          Int                 @default(0) @map("retry_count")
  requiresApproval    Boolean             @default(false) @map("requires_approval")
  approvers           String[]            @default([])
  
  // Stats
  runCount            Int                 @default(0) @map("run_count")
  lastRunAt           DateTime?           @map("last_run_at")
  lastRunStatus       String?             @map("last_run_status")
  
  createdAt           DateTime            @default(now()) @map("created_at")
  updatedAt           DateTime            @updatedAt @map("updated_at")
  deletedAt           DateTime?           @map("deleted_at")
  createdById         String?             @map("created_by_id")
  
  organization        Organization        @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  workspace           Workspace?          @relation(fields: [workspaceId], references: [id])
  
  executions          AutomationExecution[]
  
  @@index([organizationId])
  @@index([status])
  @@index([type])
  @@map("automations")
}

model AutomationExecution {
  id                  String          @id @default(uuid())
  automationId        String          @map("automation_id")
  
  status              ExecutionStatus @default(PENDING)
  
  // Trigger info
  triggeredById       String?         @map("triggered_by_id")
  triggerType         String          @map("trigger_type")
  triggerData         Json?           @map("trigger_data")
  
  // Execution details
  currentStep         Int             @default(0) @map("current_step")
  stepResults         Json            @default("[]") @map("step_results")
  
  // Timing
  startedAt           DateTime?       @map("started_at")
  completedAt         DateTime?       @map("completed_at")
  
  // Output
  output              Json?
  error               String?
  
  // Approval
  approvalStatus      String?         @map("approval_status")
  approvedById        String?         @map("approved_by_id")
  approvedAt          DateTime?       @map("approved_at")
  
  createdAt           DateTime        @default(now()) @map("created_at")
  updatedAt           DateTime        @updatedAt @map("updated_at")
  
  automation          Automation      @relation(fields: [automationId], references: [id], onDelete: Cascade)
  
  @@index([automationId])
  @@index([status])
  @@index([startedAt])
  @@map("automation_executions")
}

// ============================================================================
// COST
// ============================================================================

model CostBudget {
  id                  String       @id @default(uuid())
  organizationId      String       @map("organization_id")
  
  name                String
  amount              Decimal      @db.Decimal(12, 2)
  period              String       // monthly, quarterly, yearly
  
  // Scope
  scope               Json         @default("{}") // { provider, tags, services }
  
  // Alerts
  alertThresholds     Int[]        @default([50, 80, 100]) @map("alert_thresholds")
  alertRecipients     String[]     @default([]) @map("alert_recipients")
  
  // Current status
  currentSpend        Decimal      @default(0) @map("current_spend") @db.Decimal(12, 2)
  forecastedSpend     Decimal?     @map("forecasted_spend") @db.Decimal(12, 2)
  
  createdAt           DateTime     @default(now()) @map("created_at")
  updatedAt           DateTime     @updatedAt @map("updated_at")
  
  organization        Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  
  @@index([organizationId])
  @@map("cost_budgets")
}

// ============================================================================
// NOTIFICATIONS
// ============================================================================

model Notification {
  id                  String              @id @default(uuid())
  userId              String              @map("user_id")
  
  type                String              // incident, deployment, alert, system
  title               String
  message             String
  
  // Links
  resourceType        String?             @map("resource_type")
  resourceId          String?             @map("resource_id")
  actionUrl           String?             @map("action_url")
  
  isRead              Boolean             @default(false) @map("is_read")
  readAt              DateTime?           @map("read_at")
  
  createdAt           DateTime            @default(now()) @map("created_at")
  
  user                User                @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  @@index([userId])
  @@index([isRead])
  @@index([createdAt])
  @@map("notifications")
}

// ============================================================================
// AUDIT LOG
// ============================================================================

model AuditLog {
  id                  String       @id @default(uuid())
  organizationId      String       @map("organization_id")
  
  // Actor
  userId              String?      @map("user_id")
  userEmail           String?      @map("user_email")
  actorType           String       @default("user") @map("actor_type") // user, system, api_key
  
  // Action
  action              String       // e.g., "user.created", "incident.resolved"
  resourceType        String       @map("resource_type")
  resourceId          String?      @map("resource_id")
  
  // Details
  description         String?
  changes             Json?        // { before: {}, after: {} }
  metadata            Json         @default("{}")
  
  // Request context
  ipAddress           String?      @map("ip_address")
  userAgent           String?      @map("user_agent")
  requestId           String?      @map("request_id")
  
  createdAt           DateTime     @default(now()) @map("created_at")
  
  organization        Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  user                User?        @relation(fields: [userId], references: [id])
  
  @@index([organizationId])
  @@index([userId])
  @@index([action])
  @@index([resourceType])
  @@index([createdAt])
  @@map("audit_logs")
}

// ============================================================================
// AI / CHAT
// ============================================================================

model ChatSession {
  id                  String        @id @default(uuid())
  organizationId      String        @map("organization_id")
  userId              String        @map("user_id")
  
  title               String?
  context             Json          @default("{}") // Current context (selected service, incident, etc.)
  
  createdAt           DateTime      @default(now()) @map("created_at")
  updatedAt           DateTime      @updatedAt @map("updated_at")
  
  messages            ChatMessage[]
  
  @@index([organizationId])
  @@index([userId])
  @@map("chat_sessions")
}

model ChatMessage {
  id                  String      @id @default(uuid())
  sessionId           String      @map("session_id")
  
  role                String      // user, assistant, system
  content             String
  
  // Tool calls
  toolCalls           Json?       @map("tool_calls")
  toolResults         Json?       @map("tool_results")
  
  // AI metadata
  model               String?
  tokensUsed          Int?        @map("tokens_used")
  latencyMs           Int?        @map("latency_ms")
  
  createdAt           DateTime    @default(now()) @map("created_at")
  
  session             ChatSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  
  @@index([sessionId])
  @@index([createdAt])
  @@map("chat_messages")
}
```

---

*Continued in 02-BACKEND-ARCHITECTURE-PART4.md (Authentication, Error Handling, Best Practices)*
