# Frontend Architecture - Complete Deep Dive

## Overview

The Frontend is the face of the DevOps AI Platform. It provides a modern, responsive, and intelligent user interface for DevOps teams to manage their infrastructure, investigate incidents, deploy applications, and interact with AI assistants.

---

## Table of Contents

1. [Technology Stack](#1-technology-stack)
2. [Why These Choices](#2-why-these-choices)
3. [Project Structure](#3-project-structure)
4. [Core Libraries & Dependencies](#4-core-libraries--dependencies)
5. [Application Architecture](#5-application-architecture)
6. [Pages & Layouts](#6-pages--layouts)
7. [Component Architecture](#7-component-architecture)
8. [State Management](#8-state-management)
9. [API Integration](#9-api-integration)
10. [Real-time Features](#10-real-time-features)

---

## 1. Technology Stack

### Core Technologies

| Category | Technology | Version | Purpose |
|----------|------------|---------|---------|
| **Framework** | Next.js | 14.x | React framework with SSR, routing, API routes |
| **Language** | TypeScript | 5.x | Type safety, better DX, fewer runtime errors |
| **UI Library** | React | 18.x | Component-based UI development |
| **Styling** | Tailwind CSS | 3.x | Utility-first CSS framework |
| **Component Library** | shadcn/ui | Latest | Beautiful, accessible components |
| **State Management** | Zustand | 4.x | Lightweight global state |
| **Server State** | TanStack Query | 5.x | Data fetching, caching, synchronization |
| **Forms** | React Hook Form | 7.x | Performant forms with validation |
| **Validation** | Zod | 3.x | Schema validation |
| **Charts** | Recharts | 2.x | Data visualization |
| **Icons** | Lucide React | Latest | Beautiful, consistent icons |
| **Real-time** | Socket.io Client | 4.x | WebSocket for real-time updates |
| **AI Chat** | Vercel AI SDK | 3.x | AI streaming, chat UI components |

### Development Tools

| Tool | Purpose |
|------|---------|
| **ESLint** | Code linting and standards |
| **Prettier** | Code formatting |
| **Husky** | Git hooks |
| **Jest** | Unit testing |
| **Playwright** | E2E testing |
| **Storybook** | Component documentation |
| **Bundle Analyzer** | Bundle size optimization |

---

## 2. Why These Choices

### Next.js 14 (App Router)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          WHY NEXT.JS?                                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ✅ Server-Side Rendering (SSR)                                             │
│     - Faster initial page loads                                             │
│     - Better SEO for public pages                                           │
│     - Improved performance on slow networks                                 │
│                                                                             │
│  ✅ App Router (Next.js 14)                                                 │
│     - File-based routing                                                    │
│     - Nested layouts                                                        │
│     - Server Components                                                     │
│     - Streaming & Suspense                                                  │
│                                                                             │
│  ✅ API Routes                                                              │
│     - Backend for frontend (BFF) patterns                                   │
│     - Proxy to backend services                                             │
│     - Auth token management                                                 │
│                                                                             │
│  ✅ Built-in Optimizations                                                  │
│     - Image optimization                                                    │
│     - Font optimization                                                     │
│     - Code splitting                                                        │
│     - Automatic prefetching                                                 │
│                                                                             │
│  ✅ Enterprise Ready                                                        │
│     - Used by Vercel, Netflix, TikTok                                       │
│     - Strong community & support                                            │
│     - Excellent TypeScript support                                          │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### TypeScript

- **Type Safety**: Catch errors at compile time
- **Better IDE Support**: Autocomplete, refactoring, navigation
- **Self-Documenting**: Types serve as documentation
- **Refactoring Confidence**: Safe large-scale changes
- **Team Scalability**: Easier onboarding, clearer contracts

### Tailwind CSS + shadcn/ui

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                     STYLING ARCHITECTURE                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   Tailwind CSS                           shadcn/ui                          │
│   ┌─────────────────────────┐           ┌─────────────────────────┐        │
│   │ • Utility-first         │           │ • Pre-built components  │        │
│   │ • No CSS files          │     +     │ • Fully customizable    │        │
│   │ • Consistent spacing    │           │ • Copy-paste, not npm   │        │
│   │ • Responsive design     │           │ • Radix UI primitives   │        │
│   │ • Dark mode support     │           │ • Accessible by default │        │
│   └─────────────────────────┘           └─────────────────────────┘        │
│                                                                             │
│   Why not Material UI / Chakra UI?                                          │
│   • More control over styling                                               │
│   • Smaller bundle size                                                     │
│   • No design system lock-in                                                │
│   • Better Tailwind integration                                             │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### State Management Strategy

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                     STATE MANAGEMENT LAYERS                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   Layer 1: Server State (TanStack Query)                                    │
│   ┌─────────────────────────────────────────────────────────────────────┐  │
│   │ • API data (services, incidents, deployments)                       │  │
│   │ • Caching & invalidation                                            │  │
│   │ • Background refetching                                             │  │
│   │ • Optimistic updates                                                │  │
│   │ • Pagination & infinite scroll                                      │  │
│   └─────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│   Layer 2: Global Client State (Zustand)                                    │
│   ┌─────────────────────────────────────────────────────────────────────┐  │
│   │ • User preferences (theme, sidebar state)                           │  │
│   │ • UI state (modals, panels)                                         │  │
│   │ • Current selections (workspace, service)                           │  │
│   │ • Chat/AI state                                                     │  │
│   └─────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│   Layer 3: Local Component State (useState/useReducer)                      │
│   ┌─────────────────────────────────────────────────────────────────────┐  │
│   │ • Form inputs                                                       │  │
│   │ • Temporary UI state                                                │  │
│   │ • Animation states                                                  │  │
│   └─────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│   Layer 4: URL State (Next.js Router)                                       │
│   ┌─────────────────────────────────────────────────────────────────────┐  │
│   │ • Filters, search queries                                           │  │
│   │ • Pagination                                                        │  │
│   │ • Tab selections                                                    │  │
│   │ • Shareable state                                                   │  │
│   └─────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Project Structure

### Complete Folder Structure

```
frontend/
├── .env.local                          # Local environment variables
├── .env.example                        # Environment template
├── .eslintrc.json                      # ESLint configuration
├── .prettierrc                         # Prettier configuration
├── next.config.js                      # Next.js configuration
├── tailwind.config.ts                  # Tailwind configuration
├── tsconfig.json                       # TypeScript configuration
├── package.json                        # Dependencies
├── postcss.config.js                   # PostCSS configuration
├── components.json                     # shadcn/ui configuration
│
├── public/                             # Static assets
│   ├── favicon.ico
│   ├── logo.svg
│   ├── images/
│   │   ├── onboarding/
│   │   ├── empty-states/
│   │   └── illustrations/
│   └── fonts/
│
├── src/
│   ├── app/                            # Next.js App Router
│   │   ├── (auth)/                     # Auth route group (no layout)
│   │   │   ├── login/
│   │   │   │   └── page.tsx
│   │   │   ├── signup/
│   │   │   │   └── page.tsx
│   │   │   ├── forgot-password/
│   │   │   │   └── page.tsx
│   │   │   ├── reset-password/
│   │   │   │   └── page.tsx
│   │   │   ├── verify-email/
│   │   │   │   └── page.tsx
│   │   │   ├── sso/
│   │   │   │   └── callback/
│   │   │   │       └── page.tsx
│   │   │   └── layout.tsx              # Auth pages layout
│   │   │
│   │   ├── (dashboard)/                # Main app route group
│   │   │   ├── layout.tsx              # Dashboard layout (sidebar, header)
│   │   │   │
│   │   │   ├── page.tsx                # Home/Overview dashboard
│   │   │   │
│   │   │   ├── services/               # Service Catalog
│   │   │   │   ├── page.tsx            # Service list
│   │   │   │   ├── [serviceId]/
│   │   │   │   │   ├── page.tsx        # Service overview
│   │   │   │   │   ├── metrics/
│   │   │   │   │   │   └── page.tsx
│   │   │   │   │   ├── logs/
│   │   │   │   │   │   └── page.tsx
│   │   │   │   │   ├── deployments/
│   │   │   │   │   │   └── page.tsx
│   │   │   │   │   ├── dependencies/
│   │   │   │   │   │   └── page.tsx
│   │   │   │   │   └── settings/
│   │   │   │   │       └── page.tsx
│   │   │   │   └── new/
│   │   │   │       └── page.tsx        # Create new service
│   │   │   │
│   │   │   ├── infrastructure/         # Infrastructure Management
│   │   │   │   ├── page.tsx            # Infrastructure overview
│   │   │   │   ├── clusters/
│   │   │   │   │   ├── page.tsx        # Kubernetes clusters list
│   │   │   │   │   └── [clusterId]/
│   │   │   │   │       ├── page.tsx    # Cluster overview
│   │   │   │   │       ├── workloads/
│   │   │   │   │       │   └── page.tsx
│   │   │   │   │       ├── nodes/
│   │   │   │   │       │   └── page.tsx
│   │   │   │   │       └── events/
│   │   │   │   │           └── page.tsx
│   │   │   │   ├── cloud/
│   │   │   │   │   ├── page.tsx        # Cloud resources
│   │   │   │   │   └── [provider]/
│   │   │   │   │       └── page.tsx
│   │   │   │   └── topology/
│   │   │   │       └── page.tsx        # Infrastructure topology map
│   │   │   │
│   │   │   ├── deployments/            # Deployment Management
│   │   │   │   ├── page.tsx            # Deployments list
│   │   │   │   ├── [deploymentId]/
│   │   │   │   │   └── page.tsx        # Deployment detail
│   │   │   │   ├── pipelines/
│   │   │   │   │   ├── page.tsx        # CI/CD pipelines
│   │   │   │   │   └── [pipelineId]/
│   │   │   │   │       └── page.tsx
│   │   │   │   └── releases/
│   │   │   │       └── page.tsx        # Release management
│   │   │   │
│   │   │   ├── incidents/              # Incident Management
│   │   │   │   ├── page.tsx            # Incidents list
│   │   │   │   ├── [incidentId]/
│   │   │   │   │   └── page.tsx        # Incident detail & war room
│   │   │   │   ├── active/
│   │   │   │   │   └── page.tsx        # Active incidents
│   │   │   │   └── postmortems/
│   │   │   │       ├── page.tsx        # Postmortems list
│   │   │   │       └── [postmortemId]/
│   │   │   │           └── page.tsx
│   │   │   │
│   │   │   ├── alerts/                 # Alerts & Monitoring
│   │   │   │   ├── page.tsx            # Alerts dashboard
│   │   │   │   ├── rules/
│   │   │   │   │   ├── page.tsx        # Alert rules
│   │   │   │   │   └── [ruleId]/
│   │   │   │   │       └── page.tsx
│   │   │   │   └── history/
│   │   │   │       └── page.tsx        # Alert history
│   │   │   │
│   │   │   ├── cost/                   # Cost Management
│   │   │   │   ├── page.tsx            # Cost dashboard
│   │   │   │   ├── breakdown/
│   │   │   │   │   └── page.tsx        # Cost breakdown
│   │   │   │   ├── recommendations/
│   │   │   │   │   └── page.tsx        # Cost optimization
│   │   │   │   ├── budgets/
│   │   │   │   │   └── page.tsx        # Budget management
│   │   │   │   └── reports/
│   │   │   │       └── page.tsx        # Cost reports
│   │   │   │
│   │   │   ├── security/               # Security Center
│   │   │   │   ├── page.tsx            # Security dashboard
│   │   │   │   ├── vulnerabilities/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── compliance/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── secrets/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── policies/
│   │   │   │       └── page.tsx
│   │   │   │
│   │   │   ├── automation/             # Automation Hub
│   │   │   │   ├── page.tsx            # Automations list
│   │   │   │   ├── [automationId]/
│   │   │   │   │   └── page.tsx        # Automation detail
│   │   │   │   ├── builder/
│   │   │   │   │   └── page.tsx        # Visual workflow builder
│   │   │   │   ├── templates/
│   │   │   │   │   └── page.tsx        # Automation templates
│   │   │   │   └── runs/
│   │   │   │       └── page.tsx        # Automation runs history
│   │   │   │
│   │   │   ├── ai/                     # AI Assistant
│   │   │   │   ├── page.tsx            # AI chat interface
│   │   │   │   └── history/
│   │   │   │       └── page.tsx        # Chat history
│   │   │   │
│   │   │   ├── observability/          # Observability
│   │   │   │   ├── page.tsx            # Observability overview
│   │   │   │   ├── metrics/
│   │   │   │   │   └── page.tsx        # Metrics explorer
│   │   │   │   ├── logs/
│   │   │   │   │   └── page.tsx        # Log explorer
│   │   │   │   ├── traces/
│   │   │   │   │   └── page.tsx        # Distributed traces
│   │   │   │   └── dashboards/
│   │   │   │       ├── page.tsx        # Custom dashboards
│   │   │   │       └── [dashboardId]/
│   │   │   │           └── page.tsx
│   │   │   │
│   │   │   ├── integrations/           # Integrations
│   │   │   │   ├── page.tsx            # Integrations overview
│   │   │   │   ├── available/
│   │   │   │   │   └── page.tsx        # Available integrations
│   │   │   │   └── [integrationId]/
│   │   │   │       └── page.tsx        # Integration config
│   │   │   │
│   │   │   └── settings/               # Settings
│   │   │       ├── page.tsx            # Settings overview
│   │   │       ├── profile/
│   │   │       │   └── page.tsx        # User profile
│   │   │       ├── organization/
│   │   │       │   └── page.tsx        # Org settings
│   │   │       ├── workspaces/
│   │   │       │   ├── page.tsx        # Workspaces list
│   │   │       │   └── [workspaceId]/
│   │   │       │       └── page.tsx
│   │   │       ├── team/
│   │   │       │   └── page.tsx        # Team management
│   │   │       ├── roles/
│   │   │       │   └── page.tsx        # Roles & permissions
│   │   │       ├── api-keys/
│   │   │       │   └── page.tsx        # API keys
│   │   │       ├── notifications/
│   │   │       │   └── page.tsx        # Notification settings
│   │   │       ├── billing/
│   │   │       │   └── page.tsx        # Billing & subscription
│   │   │       └── audit-log/
│   │   │           └── page.tsx        # Audit log
│   │   │
│   │   ├── api/                        # API Routes (BFF)
│   │   │   ├── auth/
│   │   │   │   ├── [...nextauth]/
│   │   │   │   │   └── route.ts        # NextAuth handlers
│   │   │   │   └── refresh/
│   │   │   │       └── route.ts        # Token refresh
│   │   │   ├── proxy/
│   │   │   │   └── [...path]/
│   │   │   │       └── route.ts        # API proxy to backend
│   │   │   └── ai/
│   │   │       └── chat/
│   │   │           └── route.ts        # AI chat streaming endpoint
│   │   │
│   │   ├── layout.tsx                  # Root layout
│   │   ├── loading.tsx                 # Global loading state
│   │   ├── error.tsx                   # Global error boundary
│   │   ├── not-found.tsx               # 404 page
│   │   └── globals.css                 # Global styles
│   │
│   ├── components/                     # React Components
│   │   ├── ui/                         # shadcn/ui components
│   │   │   ├── button.tsx
│   │   │   ├── input.tsx
│   │   │   ├── card.tsx
│   │   │   ├── dialog.tsx
│   │   │   ├── dropdown-menu.tsx
│   │   │   ├── select.tsx
│   │   │   ├── table.tsx
│   │   │   ├── tabs.tsx
│   │   │   ├── toast.tsx
│   │   │   ├── tooltip.tsx
│   │   │   ├── badge.tsx
│   │   │   ├── avatar.tsx
│   │   │   ├── skeleton.tsx
│   │   │   ├── sheet.tsx
│   │   │   ├── command.tsx
│   │   │   ├── popover.tsx
│   │   │   ├── calendar.tsx
│   │   │   ├── slider.tsx
│   │   │   ├── switch.tsx
│   │   │   ├── textarea.tsx
│   │   │   ├── form.tsx
│   │   │   ├── alert.tsx
│   │   │   ├── alert-dialog.tsx
│   │   │   ├── accordion.tsx
│   │   │   ├── progress.tsx
│   │   │   ├── separator.tsx
│   │   │   ├── scroll-area.tsx
│   │   │   ├── navigation-menu.tsx
│   │   │   ├── context-menu.tsx
│   │   │   ├── hover-card.tsx
│   │   │   └── ... (more shadcn components)
│   │   │
│   │   ├── layout/                     # Layout components
│   │   │   ├── header.tsx              # Top navigation header
│   │   │   ├── sidebar.tsx             # Main navigation sidebar
│   │   │   ├── sidebar-nav.tsx         # Sidebar navigation items
│   │   │   ├── breadcrumbs.tsx         # Breadcrumb navigation
│   │   │   ├── page-header.tsx         # Page title & actions
│   │   │   ├── footer.tsx              # Footer
│   │   │   ├── mobile-nav.tsx          # Mobile navigation
│   │   │   └── theme-toggle.tsx        # Dark/light mode toggle
│   │   │
│   │   ├── common/                     # Shared components
│   │   │   ├── data-table/             # Reusable data table
│   │   │   │   ├── data-table.tsx
│   │   │   │   ├── data-table-pagination.tsx
│   │   │   │   ├── data-table-toolbar.tsx
│   │   │   │   ├── data-table-faceted-filter.tsx
│   │   │   │   ├── data-table-view-options.tsx
│   │   │   │   └── data-table-row-actions.tsx
│   │   │   ├── empty-state.tsx         # Empty state placeholder
│   │   │   ├── error-boundary.tsx      # Error boundary wrapper
│   │   │   ├── loading-spinner.tsx     # Loading indicator
│   │   │   ├── confirm-dialog.tsx      # Confirmation dialog
│   │   │   ├── search-input.tsx        # Global search
│   │   │   ├── date-range-picker.tsx   # Date range selector
│   │   │   ├── time-range-picker.tsx   # Time range selector
│   │   │   ├── status-badge.tsx        # Status indicator badge
│   │   │   ├── health-indicator.tsx    # Health status indicator
│   │   │   ├── severity-badge.tsx      # Severity level badge
│   │   │   ├── user-avatar.tsx         # User avatar
│   │   │   ├── copy-button.tsx         # Copy to clipboard
│   │   │   ├── code-block.tsx          # Code display
│   │   │   ├── json-viewer.tsx         # JSON viewer
│   │   │   ├── markdown-renderer.tsx   # Markdown content
│   │   │   ├── relative-time.tsx       # Relative time display
│   │   │   ├── metric-card.tsx         # Metric display card
│   │   │   ├── stat-card.tsx           # Statistics card
│   │   │   └── trend-indicator.tsx     # Trend up/down indicator
│   │   │
│   │   ├── charts/                     # Chart components
│   │   │   ├── line-chart.tsx          # Time series chart
│   │   │   ├── area-chart.tsx          # Area chart
│   │   │   ├── bar-chart.tsx           # Bar chart
│   │   │   ├── pie-chart.tsx           # Pie/donut chart
│   │   │   ├── sparkline.tsx           # Mini sparkline
│   │   │   ├── heatmap.tsx             # Heatmap chart
│   │   │   ├── gauge-chart.tsx         # Gauge/dial chart
│   │   │   └── chart-tooltip.tsx       # Custom chart tooltip
│   │   │
│   │   ├── ai/                         # AI-related components
│   │   │   ├── chat-panel.tsx          # Sliding AI chat panel
│   │   │   ├── chat-message.tsx        # Chat message bubble
│   │   │   ├── chat-input.tsx          # Chat input with commands
│   │   │   ├── chat-suggestions.tsx    # AI suggestions
│   │   │   ├── tool-call-display.tsx   # Show tool execution
│   │   │   ├── ai-thinking.tsx         # AI thinking indicator
│   │   │   ├── action-buttons.tsx      # AI suggested actions
│   │   │   └── context-indicator.tsx   # Current context display
│   │   │
│   │   ├── services/                   # Service-specific components
│   │   │   ├── service-card.tsx        # Service summary card
│   │   │   ├── service-health.tsx      # Service health status
│   │   │   ├── service-metrics.tsx     # Service metrics overview
│   │   │   ├── dependency-graph.tsx    # Service dependency graph
│   │   │   └── service-selector.tsx    # Service picker
│   │   │
│   │   ├── infrastructure/             # Infrastructure components
│   │   │   ├── cluster-card.tsx        # K8s cluster card
│   │   │   ├── pod-list.tsx            # Pod list table
│   │   │   ├── node-status.tsx         # Node status
│   │   │   ├── resource-usage.tsx      # Resource usage bars
│   │   │   ├── topology-graph.tsx      # Infrastructure topology
│   │   │   └── cloud-resource-card.tsx # Cloud resource card
│   │   │
│   │   ├── deployments/                # Deployment components
│   │   │   ├── deployment-card.tsx     # Deployment card
│   │   │   ├── deployment-timeline.tsx # Deployment timeline
│   │   │   ├── pipeline-view.tsx       # CI/CD pipeline view
│   │   │   ├── rollback-dialog.tsx     # Rollback confirmation
│   │   │   ├── deploy-button.tsx       # Deploy action button
│   │   │   └── canary-progress.tsx     # Canary deployment progress
│   │   │
│   │   ├── incidents/                  # Incident components
│   │   │   ├── incident-card.tsx       # Incident summary card
│   │   │   ├── incident-timeline.tsx   # Incident timeline
│   │   │   ├── war-room.tsx            # Incident war room
│   │   │   ├── incident-actions.tsx    # Incident actions panel
│   │   │   ├── responder-list.tsx      # Incident responders
│   │   │   ├── severity-selector.tsx   # Severity picker
│   │   │   └── status-updater.tsx      # Status update form
│   │   │
│   │   ├── alerts/                     # Alert components
│   │   │   ├── alert-card.tsx          # Alert card
│   │   │   ├── alert-list.tsx          # Alerts list
│   │   │   ├── alert-rule-form.tsx     # Alert rule editor
│   │   │   └── alert-conditions.tsx    # Alert condition builder
│   │   │
│   │   ├── cost/                       # Cost components
│   │   │   ├── cost-breakdown.tsx      # Cost breakdown chart
│   │   │   ├── cost-trend.tsx          # Cost trend chart
│   │   │   ├── savings-card.tsx        # Savings opportunity
│   │   │   ├── budget-progress.tsx     # Budget progress
│   │   │   └── resource-cost-table.tsx # Resource cost table
│   │   │
│   │   ├── security/                   # Security components
│   │   │   ├── vulnerability-card.tsx  # Vulnerability card
│   │   │   ├── compliance-score.tsx    # Compliance score
│   │   │   ├── security-finding.tsx    # Security finding
│   │   │   └── policy-editor.tsx       # Security policy editor
│   │   │
│   │   ├── automation/                 # Automation components
│   │   │   ├── workflow-canvas.tsx     # Visual workflow canvas
│   │   │   ├── workflow-node.tsx       # Workflow node
│   │   │   ├── workflow-edge.tsx       # Workflow connection
│   │   │   ├── trigger-config.tsx      # Trigger configuration
│   │   │   ├── action-config.tsx       # Action configuration
│   │   │   └── run-history.tsx         # Run history table
│   │   │
│   │   ├── observability/              # Observability components
│   │   │   ├── log-viewer.tsx          # Log viewer
│   │   │   ├── log-entry.tsx           # Single log entry
│   │   │   ├── log-filters.tsx         # Log filters
│   │   │   ├── metric-explorer.tsx     # Metrics explorer
│   │   │   ├── trace-view.tsx          # Trace visualization
│   │   │   ├── span-detail.tsx         # Span detail panel
│   │   │   └── dashboard-widget.tsx    # Dashboard widget
│   │   │
│   │   ├── integrations/               # Integration components
│   │   │   ├── integration-card.tsx    # Integration card
│   │   │   ├── integration-form.tsx    # Integration config form
│   │   │   └── connection-status.tsx   # Connection status
│   │   │
│   │   └── settings/                   # Settings components
│   │       ├── user-form.tsx           # User profile form
│   │       ├── team-member-list.tsx    # Team members
│   │       ├── role-editor.tsx         # Role permission editor
│   │       ├── api-key-list.tsx        # API keys list
│   │       ├── notification-prefs.tsx  # Notification preferences
│   │       └── billing-overview.tsx    # Billing info
│   │
│   ├── hooks/                          # Custom React hooks
│   │   ├── use-auth.ts                 # Authentication hook
│   │   ├── use-user.ts                 # Current user hook
│   │   ├── use-organization.ts         # Organization context
│   │   ├── use-workspace.ts            # Workspace context
│   │   ├── use-permissions.ts          # Permission checking
│   │   ├── use-debounce.ts             # Debounce hook
│   │   ├── use-throttle.ts             # Throttle hook
│   │   ├── use-local-storage.ts        # Local storage hook
│   │   ├── use-media-query.ts          # Responsive hook
│   │   ├── use-clipboard.ts            # Clipboard hook
│   │   ├── use-websocket.ts            # WebSocket hook
│   │   ├── use-realtime.ts             # Real-time updates hook
│   │   ├── use-toast.ts                # Toast notifications
│   │   ├── use-keyboard-shortcut.ts    # Keyboard shortcuts
│   │   ├── use-infinite-scroll.ts      # Infinite scrolling
│   │   └── use-ai-chat.ts              # AI chat hook
│   │
│   ├── lib/                            # Utility libraries
│   │   ├── api/                        # API client
│   │   │   ├── client.ts               # Axios/fetch client
│   │   │   ├── endpoints.ts            # API endpoints
│   │   │   ├── types.ts                # API types
│   │   │   └── interceptors.ts         # Request/response interceptors
│   │   ├── auth/                       # Authentication
│   │   │   ├── auth-options.ts         # NextAuth options
│   │   │   ├── session.ts              # Session utilities
│   │   │   └── guards.ts               # Auth guards
│   │   ├── utils/                      # Utility functions
│   │   │   ├── cn.ts                   # Class name merger
│   │   │   ├── format.ts               # Formatting utilities
│   │   │   ├── date.ts                 # Date utilities
│   │   │   ├── number.ts               # Number formatting
│   │   │   ├── string.ts               # String utilities
│   │   │   └── validation.ts           # Validation helpers
│   │   ├── constants/                  # Constants
│   │   │   ├── routes.ts               # Route constants
│   │   │   ├── permissions.ts          # Permission constants
│   │   │   ├── status.ts               # Status enums
│   │   │   └── config.ts               # App configuration
│   │   └── socket/                     # WebSocket
│   │       ├── client.ts               # Socket.io client
│   │       └── events.ts               # Event types
│   │
│   ├── stores/                         # Zustand stores
│   │   ├── auth-store.ts               # Auth state
│   │   ├── ui-store.ts                 # UI state
│   │   ├── workspace-store.ts          # Workspace state
│   │   ├── chat-store.ts               # AI chat state
│   │   └── notification-store.ts       # Notification state
│   │
│   ├── services/                       # API service layer
│   │   ├── auth.service.ts             # Auth API calls
│   │   ├── user.service.ts             # User API calls
│   │   ├── organization.service.ts     # Org API calls
│   │   ├── workspace.service.ts        # Workspace API calls
│   │   ├── service.service.ts          # Service catalog API
│   │   ├── infrastructure.service.ts   # Infrastructure API
│   │   ├── deployment.service.ts       # Deployment API
│   │   ├── incident.service.ts         # Incident API
│   │   ├── alert.service.ts            # Alert API
│   │   ├── cost.service.ts             # Cost API
│   │   ├── security.service.ts         # Security API
│   │   ├── automation.service.ts       # Automation API
│   │   ├── ai.service.ts               # AI API
│   │   ├── observability.service.ts    # Observability API
│   │   ├── integration.service.ts      # Integration API
│   │   └── notification.service.ts     # Notification API
│   │
│   ├── queries/                        # TanStack Query hooks
│   │   ├── use-services.ts             # Services queries
│   │   ├── use-incidents.ts            # Incidents queries
│   │   ├── use-deployments.ts          # Deployments queries
│   │   ├── use-clusters.ts             # Clusters queries
│   │   ├── use-alerts.ts               # Alerts queries
│   │   ├── use-cost.ts                 # Cost queries
│   │   ├── use-security.ts             # Security queries
│   │   ├── use-automations.ts          # Automation queries
│   │   ├── use-observability.ts        # Observability queries
│   │   ├── use-integrations.ts         # Integration queries
│   │   └── use-users.ts                # User queries
│   │
│   ├── types/                          # TypeScript types
│   │   ├── api.ts                      # API response types
│   │   ├── user.ts                     # User types
│   │   ├── organization.ts             # Organization types
│   │   ├── workspace.ts                # Workspace types
│   │   ├── service.ts                  # Service types
│   │   ├── incident.ts                 # Incident types
│   │   ├── deployment.ts               # Deployment types
│   │   ├── infrastructure.ts           # Infrastructure types
│   │   ├── alert.ts                    # Alert types
│   │   ├── cost.ts                     # Cost types
│   │   ├── security.ts                 # Security types
│   │   ├── automation.ts               # Automation types
│   │   ├── observability.ts            # Observability types
│   │   └── integration.ts              # Integration types
│   │
│   ├── providers/                      # React context providers
│   │   ├── auth-provider.tsx           # Auth context
│   │   ├── query-provider.tsx          # TanStack Query provider
│   │   ├── theme-provider.tsx          # Theme context
│   │   ├── toast-provider.tsx          # Toast context
│   │   ├── socket-provider.tsx         # WebSocket context
│   │   └── workspace-provider.tsx      # Workspace context
│   │
│   ├── config/                         # Configuration
│   │   ├── site.ts                     # Site metadata
│   │   ├── navigation.ts               # Navigation config
│   │   └── dashboard.ts                # Dashboard config
│   │
│   └── styles/                         # Additional styles
│       ├── themes/
│       │   ├── light.css
│       │   └── dark.css
│       └── components/
│           └── custom.css
│
├── tests/                              # Tests
│   ├── unit/                           # Unit tests
│   │   ├── components/
│   │   ├── hooks/
│   │   └── utils/
│   ├── integration/                    # Integration tests
│   └── e2e/                            # E2E tests (Playwright)
│       ├── auth.spec.ts
│       ├── dashboard.spec.ts
│       └── incidents.spec.ts
│
├── .storybook/                         # Storybook config
│   ├── main.ts
│   └── preview.ts
│
└── stories/                            # Component stories
    ├── Button.stories.tsx
    ├── Card.stories.tsx
    └── ...
```

---

## 4. Core Libraries & Dependencies

### package.json

```json
{
  "name": "devops-ai-platform-frontend",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "lint:fix": "next lint --fix",
    "format": "prettier --write .",
    "type-check": "tsc --noEmit",
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "test:e2e": "playwright test",
    "storybook": "storybook dev -p 6006",
    "build-storybook": "storybook build",
    "analyze": "ANALYZE=true next build"
  },
  "dependencies": {
    "next": "14.2.0",
    "react": "18.3.0",
    "react-dom": "18.3.0",

    "@tanstack/react-query": "5.28.0",
    "@tanstack/react-query-devtools": "5.28.0",
    "zustand": "4.5.0",
    "immer": "10.0.0",

    "next-auth": "4.24.0",
    "jose": "5.2.0",

    "tailwindcss": "3.4.0",
    "tailwindcss-animate": "1.0.7",
    "@tailwindcss/typography": "0.5.10",
    "class-variance-authority": "0.7.0",
    "clsx": "2.1.0",
    "tailwind-merge": "2.2.0",

    "@radix-ui/react-accordion": "1.1.2",
    "@radix-ui/react-alert-dialog": "1.0.5",
    "@radix-ui/react-aspect-ratio": "1.0.3",
    "@radix-ui/react-avatar": "1.0.4",
    "@radix-ui/react-checkbox": "1.0.4",
    "@radix-ui/react-collapsible": "1.0.3",
    "@radix-ui/react-context-menu": "2.1.5",
    "@radix-ui/react-dialog": "1.0.5",
    "@radix-ui/react-dropdown-menu": "2.0.6",
    "@radix-ui/react-hover-card": "1.0.7",
    "@radix-ui/react-label": "2.0.2",
    "@radix-ui/react-menubar": "1.0.4",
    "@radix-ui/react-navigation-menu": "1.1.4",
    "@radix-ui/react-popover": "1.0.7",
    "@radix-ui/react-progress": "1.0.3",
    "@radix-ui/react-radio-group": "1.1.3",
    "@radix-ui/react-scroll-area": "1.0.5",
    "@radix-ui/react-select": "2.0.0",
    "@radix-ui/react-separator": "1.0.3",
    "@radix-ui/react-slider": "1.1.2",
    "@radix-ui/react-slot": "1.0.2",
    "@radix-ui/react-switch": "1.0.3",
    "@radix-ui/react-tabs": "1.0.4",
    "@radix-ui/react-toast": "1.1.5",
    "@radix-ui/react-toggle": "1.0.3",
    "@radix-ui/react-toggle-group": "1.0.4",
    "@radix-ui/react-tooltip": "1.0.7",

    "lucide-react": "0.350.0",

    "react-hook-form": "7.50.0",
    "@hookform/resolvers": "3.3.4",
    "zod": "3.22.0",

    "recharts": "2.12.0",
    "react-flow-renderer": "10.3.0",
    "reactflow": "11.10.0",

    "ai": "3.0.0",
    "socket.io-client": "4.7.0",

    "axios": "1.6.0",
    "date-fns": "3.3.0",
    "date-fns-tz": "2.0.0",
    "lodash": "4.17.21",
    "numeral": "2.0.6",
    "uuid": "9.0.0",

    "cmdk": "1.0.0",
    "sonner": "1.4.0",
    "vaul": "0.9.0",
    "embla-carousel-react": "8.0.0",
    "input-otp": "1.2.0",

    "react-syntax-highlighter": "15.5.0",
    "react-markdown": "9.0.0",
    "remark-gfm": "4.0.0",

    "@monaco-editor/react": "4.6.0",

    "react-day-picker": "8.10.0",

    "next-themes": "0.2.1"
  },
  "devDependencies": {
    "@types/node": "20.11.0",
    "@types/react": "18.2.55",
    "@types/react-dom": "18.2.19",
    "@types/lodash": "4.14.202",
    "@types/uuid": "9.0.8",
    "typescript": "5.3.0",

    "eslint": "8.56.0",
    "eslint-config-next": "14.1.0",
    "eslint-plugin-react-hooks": "4.6.0",
    "@typescript-eslint/eslint-plugin": "6.21.0",
    "@typescript-eslint/parser": "6.21.0",

    "prettier": "3.2.0",
    "prettier-plugin-tailwindcss": "0.5.11",

    "autoprefixer": "10.4.17",
    "postcss": "8.4.35",

    "jest": "29.7.0",
    "@testing-library/react": "14.2.0",
    "@testing-library/jest-dom": "6.4.0",
    "@testing-library/user-event": "14.5.0",
    "jest-environment-jsdom": "29.7.0",

    "@playwright/test": "1.41.0",

    "@storybook/addon-essentials": "7.6.0",
    "@storybook/addon-interactions": "7.6.0",
    "@storybook/addon-links": "7.6.0",
    "@storybook/nextjs": "7.6.0",
    "@storybook/react": "7.6.0",
    "@storybook/testing-library": "0.2.2",
    "storybook": "7.6.0",

    "@next/bundle-analyzer": "14.1.0",

    "husky": "9.0.0",
    "lint-staged": "15.2.0"
  }
}
```

### Library Purposes & Usage

#### Core Framework

| Library | Purpose | Usage |
|---------|---------|-------|
| **next** | React framework | Server components, routing, API routes, SSR |
| **react** | UI library | Building component-based UI |
| **typescript** | Type safety | Static typing throughout the codebase |

#### State Management

| Library | Purpose | Usage |
|---------|---------|-------|
| **@tanstack/react-query** | Server state management | API data fetching, caching, synchronization |
| **zustand** | Client state management | Global UI state, user preferences |
| **immer** | Immutable updates | Simplify state mutations in stores |

#### UI Components

| Library | Purpose | Usage |
|---------|---------|-------|
| **@radix-ui/*** | Accessible primitives | Foundation for shadcn/ui components |
| **lucide-react** | Icons | Consistent iconography throughout |
| **class-variance-authority** | Component variants | Type-safe component styling |
| **clsx** + **tailwind-merge** | Class merging | Combine Tailwind classes safely |
| **cmdk** | Command palette | Global search and command interface |
| **sonner** | Toast notifications | User feedback messages |
| **vaul** | Drawer component | Mobile-friendly dialogs |

#### Forms & Validation

| Library | Purpose | Usage |
|---------|---------|-------|
| **react-hook-form** | Form management | Performant form handling |
| **zod** | Schema validation | Form and API validation |
| **@hookform/resolvers** | Form + Zod bridge | Connect validation to forms |

#### Data Visualization

| Library | Purpose | Usage |
|---------|---------|-------|
| **recharts** | Charts | Metrics, cost, usage visualization |
| **reactflow** | Flow diagrams | Automation workflow builder, topology |

#### AI & Real-time

| Library | Purpose | Usage |
|---------|---------|-------|
| **ai** (Vercel AI SDK) | AI streaming | Chat UI, streaming responses |
| **socket.io-client** | WebSocket | Real-time updates (alerts, logs) |

#### Utilities

| Library | Purpose | Usage |
|---------|---------|-------|
| **axios** | HTTP client | API requests |
| **date-fns** | Date utilities | Date formatting, manipulation |
| **lodash** | Utility functions | Debounce, throttle, deep operations |
| **numeral** | Number formatting | Cost, metrics display |
| **uuid** | Unique IDs | Client-side ID generation |

#### Code & Content

| Library | Purpose | Usage |
|---------|---------|-------|
| **@monaco-editor/react** | Code editor | Terraform, YAML, script editing |
| **react-markdown** | Markdown rendering | AI responses, documentation |
| **react-syntax-highlighter** | Code highlighting | Log, code display |

---

*Continued in 04-FRONTEND-ARCHITECTURE-PART2.md*
