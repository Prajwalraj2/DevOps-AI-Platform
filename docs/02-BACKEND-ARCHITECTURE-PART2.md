# Backend Architecture - Part 2: API Routes

## 6. API Routes

### API Versioning Strategy

```
Base URL: https://api.devopsai.com/v1

Versioning: URL-based (/v1, /v2)
Format: JSON
Auth: Bearer token (JWT)
```

### Complete API Route Catalog

---

### 6.1 Health & System Routes

```
GET    /health                          # Basic health check
GET    /health/ready                    # Readiness probe (K8s)
GET    /health/live                     # Liveness probe (K8s)
GET    /metrics                         # Prometheus metrics
```

---

### 6.2 Authentication Routes

```
# Public Auth
POST   /api/v1/auth/register            # Register new user
POST   /api/v1/auth/login               # Login with email/password
POST   /api/v1/auth/logout              # Logout (invalidate token)
POST   /api/v1/auth/refresh             # Refresh access token
POST   /api/v1/auth/forgot-password     # Request password reset
POST   /api/v1/auth/reset-password      # Reset password with token
POST   /api/v1/auth/verify-email        # Verify email address

# SSO/SAML
GET    /api/v1/auth/sso/:provider       # Initiate SSO flow
POST   /api/v1/auth/sso/:provider/callback  # SSO callback
GET    /api/v1/auth/saml/metadata       # SAML metadata
POST   /api/v1/auth/saml/login          # SAML login
POST   /api/v1/auth/saml/callback       # SAML assertion callback

# MFA
POST   /api/v1/auth/mfa/setup           # Setup MFA
POST   /api/v1/auth/mfa/verify          # Verify MFA code
POST   /api/v1/auth/mfa/disable         # Disable MFA

# API Keys
GET    /api/v1/auth/api-keys            # List API keys
POST   /api/v1/auth/api-keys            # Create API key
DELETE /api/v1/auth/api-keys/:id        # Revoke API key

# Session
GET    /api/v1/auth/sessions            # List active sessions
DELETE /api/v1/auth/sessions/:id        # Revoke session
DELETE /api/v1/auth/sessions            # Revoke all sessions
```

---

### 6.3 User Routes

```
# Current User
GET    /api/v1/users/me                 # Get current user profile
PATCH  /api/v1/users/me                 # Update current user profile
PUT    /api/v1/users/me/password        # Change password
PUT    /api/v1/users/me/avatar          # Update avatar
GET    /api/v1/users/me/preferences     # Get user preferences
PATCH  /api/v1/users/me/preferences     # Update preferences
GET    /api/v1/users/me/notifications   # Get notification settings
PATCH  /api/v1/users/me/notifications   # Update notification settings

# User Management (Admin)
GET    /api/v1/users                    # List users (paginated)
GET    /api/v1/users/:id                # Get user by ID
POST   /api/v1/users                    # Create user
PATCH  /api/v1/users/:id                # Update user
DELETE /api/v1/users/:id                # Delete user (soft delete)
POST   /api/v1/users/:id/suspend        # Suspend user
POST   /api/v1/users/:id/activate       # Activate user
```

---

### 6.4 Organization Routes

```
# Organizations
GET    /api/v1/organizations            # List user's organizations
POST   /api/v1/organizations            # Create organization
GET    /api/v1/organizations/:id        # Get organization details
PATCH  /api/v1/organizations/:id        # Update organization
DELETE /api/v1/organizations/:id        # Delete organization

# Organization Settings
GET    /api/v1/organizations/:id/settings      # Get org settings
PATCH  /api/v1/organizations/:id/settings      # Update org settings
GET    /api/v1/organizations/:id/billing       # Get billing info
PATCH  /api/v1/organizations/:id/billing       # Update billing

# Organization Members
GET    /api/v1/organizations/:id/members       # List members
POST   /api/v1/organizations/:id/members       # Add member
PATCH  /api/v1/organizations/:id/members/:uid  # Update member role
DELETE /api/v1/organizations/:id/members/:uid  # Remove member

# Organization Invites
GET    /api/v1/organizations/:id/invites       # List pending invites
POST   /api/v1/organizations/:id/invites       # Send invite
DELETE /api/v1/organizations/:id/invites/:iid  # Cancel invite
POST   /api/v1/invites/:token/accept           # Accept invite

# SSO Configuration
GET    /api/v1/organizations/:id/sso           # Get SSO config
PUT    /api/v1/organizations/:id/sso           # Configure SSO
DELETE /api/v1/organizations/:id/sso           # Disable SSO
```

---

### 6.5 Workspace Routes

```
# Workspaces
GET    /api/v1/workspaces               # List workspaces (in current org)
POST   /api/v1/workspaces               # Create workspace
GET    /api/v1/workspaces/:id           # Get workspace details
PATCH  /api/v1/workspaces/:id           # Update workspace
DELETE /api/v1/workspaces/:id           # Delete workspace

# Workspace Members
GET    /api/v1/workspaces/:id/members   # List workspace members
POST   /api/v1/workspaces/:id/members   # Add member to workspace
PATCH  /api/v1/workspaces/:id/members/:uid  # Update member role
DELETE /api/v1/workspaces/:id/members/:uid  # Remove member

# Workspace Settings
GET    /api/v1/workspaces/:id/settings  # Get workspace settings
PATCH  /api/v1/workspaces/:id/settings  # Update workspace settings
```

---

### 6.6 Integration Routes

```
# Integrations Catalog
GET    /api/v1/integrations/catalog     # List available integrations
GET    /api/v1/integrations/catalog/:type  # Get integration details

# Connected Integrations
GET    /api/v1/integrations             # List connected integrations
POST   /api/v1/integrations             # Connect new integration
GET    /api/v1/integrations/:id         # Get integration details
PATCH  /api/v1/integrations/:id         # Update integration config
DELETE /api/v1/integrations/:id         # Disconnect integration

# Integration Actions
POST   /api/v1/integrations/:id/test    # Test connection
POST   /api/v1/integrations/:id/sync    # Trigger manual sync
GET    /api/v1/integrations/:id/status  # Get sync status
GET    /api/v1/integrations/:id/logs    # Get sync logs

# OAuth Flows
GET    /api/v1/integrations/oauth/:provider/authorize   # Start OAuth
GET    /api/v1/integrations/oauth/:provider/callback    # OAuth callback

# Webhooks
POST   /api/v1/webhooks/:provider/:integrationId       # Receive webhooks
```

---

### 6.7 Service Catalog Routes

```
# Services
GET    /api/v1/services                 # List services (paginated)
POST   /api/v1/services                 # Create/register service
GET    /api/v1/services/:id             # Get service details
PATCH  /api/v1/services/:id             # Update service
DELETE /api/v1/services/:id             # Delete service

# Service Metadata
GET    /api/v1/services/:id/dependencies    # Get dependencies
PUT    /api/v1/services/:id/dependencies    # Update dependencies
GET    /api/v1/services/:id/owners          # Get owners
PUT    /api/v1/services/:id/owners          # Update owners
GET    /api/v1/services/:id/tags            # Get tags
PUT    /api/v1/services/:id/tags            # Update tags

# Service Health
GET    /api/v1/services/:id/health          # Get health status
GET    /api/v1/services/:id/metrics         # Get metrics
GET    /api/v1/services/:id/slos            # Get SLO status

# Service Deployments
GET    /api/v1/services/:id/deployments     # List deployments
GET    /api/v1/services/:id/deployments/latest  # Get latest deployment

# Service Incidents
GET    /api/v1/services/:id/incidents       # List related incidents

# Service Discovery (Auto)
POST   /api/v1/services/discover            # Trigger discovery
GET    /api/v1/services/discovered          # List discovered services
POST   /api/v1/services/discovered/:id/import  # Import discovered service
```

---

### 6.8 Infrastructure Routes

```
# Clusters (Kubernetes)
GET    /api/v1/infrastructure/clusters          # List clusters
GET    /api/v1/infrastructure/clusters/:id      # Get cluster details
GET    /api/v1/infrastructure/clusters/:id/namespaces   # List namespaces
GET    /api/v1/infrastructure/clusters/:id/nodes        # List nodes
GET    /api/v1/infrastructure/clusters/:id/workloads    # List workloads

# Namespaces
GET    /api/v1/infrastructure/namespaces/:id            # Get namespace
GET    /api/v1/infrastructure/namespaces/:id/pods       # List pods
GET    /api/v1/infrastructure/namespaces/:id/services   # List K8s services
GET    /api/v1/infrastructure/namespaces/:id/deployments # List deployments

# Pods
GET    /api/v1/infrastructure/pods/:id                  # Get pod details
GET    /api/v1/infrastructure/pods/:id/logs             # Get pod logs
POST   /api/v1/infrastructure/pods/:id/restart          # Restart pod
POST   /api/v1/infrastructure/pods/:id/exec             # Exec into pod

# Cloud Resources
GET    /api/v1/infrastructure/cloud/resources           # List cloud resources
GET    /api/v1/infrastructure/cloud/resources/:id       # Get resource details
GET    /api/v1/infrastructure/cloud/topology            # Get topology map

# Terraform
GET    /api/v1/infrastructure/terraform/states          # List TF states
GET    /api/v1/infrastructure/terraform/states/:id      # Get TF state
POST   /api/v1/infrastructure/terraform/plan            # Run TF plan
POST   /api/v1/infrastructure/terraform/apply           # Run TF apply (approval)
GET    /api/v1/infrastructure/terraform/drift           # Get drift status
```

---

### 6.9 Deployment Routes

```
# Deployments
GET    /api/v1/deployments                      # List deployments
POST   /api/v1/deployments                      # Create deployment
GET    /api/v1/deployments/:id                  # Get deployment details
POST   /api/v1/deployments/:id/cancel           # Cancel deployment
POST   /api/v1/deployments/:id/rollback         # Rollback deployment
POST   /api/v1/deployments/:id/promote          # Promote canary
POST   /api/v1/deployments/:id/approve          # Approve deployment

# Deployment Analysis
GET    /api/v1/deployments/:id/risk             # Get risk analysis
GET    /api/v1/deployments/:id/diff             # Get change diff
GET    /api/v1/deployments/:id/metrics          # Get deployment metrics
GET    /api/v1/deployments/:id/logs             # Get deployment logs
GET    /api/v1/deployments/:id/timeline         # Get deployment timeline

# Pipelines
GET    /api/v1/pipelines                        # List pipelines
GET    /api/v1/pipelines/:id                    # Get pipeline details
POST   /api/v1/pipelines/:id/trigger            # Trigger pipeline
GET    /api/v1/pipelines/:id/runs               # List pipeline runs
GET    /api/v1/pipelines/:id/runs/:runId        # Get run details
POST   /api/v1/pipelines/:id/runs/:runId/cancel # Cancel run
POST   /api/v1/pipelines/:id/runs/:runId/retry  # Retry run

# Releases
GET    /api/v1/releases                         # List releases
GET    /api/v1/releases/:id                     # Get release details
POST   /api/v1/releases/:id/deploy              # Deploy release
```

---

### 6.10 Incident Routes

```
# Incidents
GET    /api/v1/incidents                        # List incidents
POST   /api/v1/incidents                        # Create incident
GET    /api/v1/incidents/:id                    # Get incident details
PATCH  /api/v1/incidents/:id                    # Update incident
DELETE /api/v1/incidents/:id                    # Delete incident

# Incident Lifecycle
POST   /api/v1/incidents/:id/acknowledge        # Acknowledge incident
POST   /api/v1/incidents/:id/escalate           # Escalate incident
POST   /api/v1/incidents/:id/resolve            # Resolve incident
POST   /api/v1/incidents/:id/reopen             # Reopen incident

# Incident Timeline
GET    /api/v1/incidents/:id/timeline           # Get incident timeline
POST   /api/v1/incidents/:id/timeline           # Add timeline entry

# Incident Updates
GET    /api/v1/incidents/:id/updates            # Get updates
POST   /api/v1/incidents/:id/updates            # Post update

# Incident Analysis
GET    /api/v1/incidents/:id/rca                # Get root cause analysis
POST   /api/v1/incidents/:id/rca/generate       # Generate RCA (AI)
GET    /api/v1/incidents/:id/similar            # Get similar incidents

# Incident Actions
POST   /api/v1/incidents/:id/runbook            # Execute runbook
GET    /api/v1/incidents/:id/actions            # List available actions
POST   /api/v1/incidents/:id/actions/:actionId  # Execute action

# Postmortem
GET    /api/v1/incidents/:id/postmortem         # Get postmortem
POST   /api/v1/incidents/:id/postmortem         # Create postmortem
PATCH  /api/v1/incidents/:id/postmortem         # Update postmortem
POST   /api/v1/incidents/:id/postmortem/generate # Generate (AI)
```

---

### 6.11 Alerts Routes

```
# Alerts
GET    /api/v1/alerts                           # List alerts
GET    /api/v1/alerts/:id                       # Get alert details
POST   /api/v1/alerts/:id/acknowledge           # Acknowledge alert
POST   /api/v1/alerts/:id/silence               # Silence alert
POST   /api/v1/alerts/:id/escalate              # Escalate alert
POST   /api/v1/alerts/:id/resolve               # Resolve alert

# Alert Rules
GET    /api/v1/alerts/rules                     # List alert rules
POST   /api/v1/alerts/rules                     # Create alert rule
GET    /api/v1/alerts/rules/:id                 # Get rule details
PATCH  /api/v1/alerts/rules/:id                 # Update rule
DELETE /api/v1/alerts/rules/:id                 # Delete rule
POST   /api/v1/alerts/rules/:id/test            # Test rule

# Silences
GET    /api/v1/alerts/silences                  # List silences
POST   /api/v1/alerts/silences                  # Create silence
DELETE /api/v1/alerts/silences/:id              # Remove silence
```

---

### 6.12 Cost Routes

```
# Cost Overview
GET    /api/v1/cost/summary                     # Get cost summary
GET    /api/v1/cost/breakdown                   # Get cost breakdown
GET    /api/v1/cost/trends                      # Get cost trends
GET    /api/v1/cost/forecast                    # Get cost forecast

# Cost by Dimension
GET    /api/v1/cost/by-service                  # Cost by service
GET    /api/v1/cost/by-team                     # Cost by team
GET    /api/v1/cost/by-environment              # Cost by environment
GET    /api/v1/cost/by-resource-type            # Cost by resource type
GET    /api/v1/cost/by-tag                      # Cost by tag

# Optimization
GET    /api/v1/cost/recommendations             # Get recommendations
GET    /api/v1/cost/recommendations/:id         # Get recommendation details
POST   /api/v1/cost/recommendations/:id/apply   # Apply recommendation
POST   /api/v1/cost/recommendations/:id/dismiss # Dismiss recommendation

# Waste Detection
GET    /api/v1/cost/waste                       # List wasted resources
GET    /api/v1/cost/waste/idle                  # Idle resources
GET    /api/v1/cost/waste/unattached            # Unattached resources
GET    /api/v1/cost/waste/oversized             # Oversized resources

# Budgets
GET    /api/v1/cost/budgets                     # List budgets
POST   /api/v1/cost/budgets                     # Create budget
GET    /api/v1/cost/budgets/:id                 # Get budget details
PATCH  /api/v1/cost/budgets/:id                 # Update budget
DELETE /api/v1/cost/budgets/:id                 # Delete budget
```

---

### 6.13 Security Routes

```
# Vulnerabilities
GET    /api/v1/security/vulnerabilities         # List vulnerabilities
GET    /api/v1/security/vulnerabilities/:id     # Get vulnerability details
POST   /api/v1/security/vulnerabilities/:id/fix # Apply fix (PR)
POST   /api/v1/security/vulnerabilities/:id/ignore  # Ignore vuln

# Security Scans
GET    /api/v1/security/scans                   # List scans
POST   /api/v1/security/scans                   # Trigger scan
GET    /api/v1/security/scans/:id               # Get scan results

# Compliance
GET    /api/v1/security/compliance              # Get compliance overview
GET    /api/v1/security/compliance/:framework   # Get framework status
GET    /api/v1/security/compliance/:framework/controls  # Get controls

# Policies
GET    /api/v1/security/policies                # List policies
POST   /api/v1/security/policies                # Create policy
GET    /api/v1/security/policies/:id            # Get policy details
PATCH  /api/v1/security/policies/:id            # Update policy
DELETE /api/v1/security/policies/:id            # Delete policy
POST   /api/v1/security/policies/:id/test       # Test policy

# Secrets Detection
GET    /api/v1/security/secrets                 # List detected secrets
POST   /api/v1/security/secrets/:id/remediate   # Remediate secret
```

---

### 6.14 Automation Routes

```
# Runbooks
GET    /api/v1/automations/runbooks             # List runbooks
POST   /api/v1/automations/runbooks             # Create runbook
GET    /api/v1/automations/runbooks/:id         # Get runbook details
PATCH  /api/v1/automations/runbooks/:id         # Update runbook
DELETE /api/v1/automations/runbooks/:id         # Delete runbook
POST   /api/v1/automations/runbooks/:id/execute # Execute runbook
POST   /api/v1/automations/runbooks/:id/test    # Test runbook

# Runbook Executions
GET    /api/v1/automations/runbooks/:id/executions    # List executions
GET    /api/v1/automations/executions/:id             # Get execution details
POST   /api/v1/automations/executions/:id/cancel      # Cancel execution
POST   /api/v1/automations/executions/:id/approve     # Approve step

# Workflows
GET    /api/v1/automations/workflows            # List workflows
POST   /api/v1/automations/workflows            # Create workflow
GET    /api/v1/automations/workflows/:id        # Get workflow details
PATCH  /api/v1/automations/workflows/:id        # Update workflow
DELETE /api/v1/automations/workflows/:id        # Delete workflow
POST   /api/v1/automations/workflows/:id/trigger    # Trigger workflow
GET    /api/v1/automations/workflows/:id/runs       # List workflow runs

# Scheduled Jobs
GET    /api/v1/automations/schedules            # List scheduled jobs
POST   /api/v1/automations/schedules            # Create schedule
GET    /api/v1/automations/schedules/:id        # Get schedule details
PATCH  /api/v1/automations/schedules/:id        # Update schedule
DELETE /api/v1/automations/schedules/:id        # Delete schedule
POST   /api/v1/automations/schedules/:id/pause  # Pause schedule
POST   /api/v1/automations/schedules/:id/resume # Resume schedule

# Triggers
GET    /api/v1/automations/triggers             # List triggers
POST   /api/v1/automations/triggers             # Create trigger
GET    /api/v1/automations/triggers/:id         # Get trigger details
PATCH  /api/v1/automations/triggers/:id         # Update trigger
DELETE /api/v1/automations/triggers/:id         # Delete trigger
```

---

### 6.15 AI Routes

```
# Chat
POST   /api/v1/ai/chat                          # Send chat message
POST   /api/v1/ai/chat/stream                   # Stream chat (SSE)
GET    /api/v1/ai/chat/history                  # Get chat history
DELETE /api/v1/ai/chat/history                  # Clear chat history

# AI Actions
POST   /api/v1/ai/investigate                   # Investigate issue
POST   /api/v1/ai/analyze                       # Analyze (logs, metrics)
POST   /api/v1/ai/generate/runbook              # Generate runbook
POST   /api/v1/ai/generate/terraform            # Generate Terraform
POST   /api/v1/ai/generate/dockerfile           # Generate Dockerfile
POST   /api/v1/ai/generate/manifest             # Generate K8s manifest
POST   /api/v1/ai/explain                       # Explain error/concept

# AI Suggestions
GET    /api/v1/ai/suggestions                   # Get proactive suggestions
POST   /api/v1/ai/suggestions/:id/apply         # Apply suggestion
POST   /api/v1/ai/suggestions/:id/dismiss       # Dismiss suggestion

# AI Agents
GET    /api/v1/ai/agents                        # List AI agents
GET    /api/v1/ai/agents/:id/runs               # List agent runs
GET    /api/v1/ai/agents/:id/runs/:runId        # Get run details
POST   /api/v1/ai/agents/:id/runs/:runId/cancel # Cancel run
```

---

### 6.16 Observability Routes

```
# Metrics
GET    /api/v1/observability/metrics/query      # Query metrics
GET    /api/v1/observability/metrics/series     # List metric series
GET    /api/v1/observability/metrics/labels     # List metric labels

# Logs
GET    /api/v1/observability/logs               # Query logs
GET    /api/v1/observability/logs/stream        # Stream logs (SSE)
GET    /api/v1/observability/logs/patterns      # Get log patterns

# Traces
GET    /api/v1/observability/traces             # Query traces
GET    /api/v1/observability/traces/:id         # Get trace details

# Dashboards
GET    /api/v1/observability/dashboards         # List dashboards
POST   /api/v1/observability/dashboards         # Create dashboard
GET    /api/v1/observability/dashboards/:id     # Get dashboard
PATCH  /api/v1/observability/dashboards/:id     # Update dashboard
DELETE /api/v1/observability/dashboards/:id     # Delete dashboard
```

---

### 6.17 Notification Routes

```
# Notification Preferences
GET    /api/v1/notifications/preferences        # Get preferences
PATCH  /api/v1/notifications/preferences        # Update preferences

# Notifications
GET    /api/v1/notifications                    # List notifications
GET    /api/v1/notifications/unread             # Get unread count
POST   /api/v1/notifications/:id/read           # Mark as read
POST   /api/v1/notifications/read-all           # Mark all as read
DELETE /api/v1/notifications/:id                # Delete notification

# Channels
GET    /api/v1/notifications/channels           # List channels
POST   /api/v1/notifications/channels           # Create channel
PATCH  /api/v1/notifications/channels/:id       # Update channel
DELETE /api/v1/notifications/channels/:id       # Delete channel
POST   /api/v1/notifications/channels/:id/test  # Test channel
```

---

### 6.18 Admin Routes

```
# System
GET    /api/v1/admin/system/stats               # Get system stats
GET    /api/v1/admin/system/config              # Get system config
PATCH  /api/v1/admin/system/config              # Update system config

# Audit Logs
GET    /api/v1/admin/audit                      # Get audit logs
GET    /api/v1/admin/audit/export               # Export audit logs

# Feature Flags
GET    /api/v1/admin/features                   # List feature flags
PATCH  /api/v1/admin/features/:id               # Toggle feature flag

# Maintenance
POST   /api/v1/admin/maintenance/enable         # Enable maintenance mode
POST   /api/v1/admin/maintenance/disable        # Disable maintenance mode

# Jobs
GET    /api/v1/admin/jobs                       # List background jobs
GET    /api/v1/admin/jobs/:id                   # Get job details
POST   /api/v1/admin/jobs/:id/retry             # Retry failed job
DELETE /api/v1/admin/jobs/:id                   # Delete job
```

---

### API Response Format

```typescript
// Success Response
{
  "success": true,
  "data": { ... },
  "meta": {
    "requestId": "req_abc123",
    "timestamp": "2024-01-15T10:30:00Z"
  }
}

// Paginated Response
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8,
    "hasNext": true,
    "hasPrev": false
  },
  "meta": {
    "requestId": "req_abc123",
    "timestamp": "2024-01-15T10:30:00Z"
  }
}

// Error Response
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request body",
    "details": [
      {
        "field": "email",
        "message": "Invalid email format"
      }
    ]
  },
  "meta": {
    "requestId": "req_abc123",
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

---

*Continued in 02-BACKEND-ARCHITECTURE-PART3.md (Database Schema)*
