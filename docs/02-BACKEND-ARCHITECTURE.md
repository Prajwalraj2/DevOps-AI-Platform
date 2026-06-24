# Backend Architecture - Complete Deep Dive

## Overview

This document provides a comprehensive deep dive into the backend architecture of the DevOps AI Platform, covering technology choices, folder structure, API design, database schema, and best practices.

---

## Table of Contents

1. [Technology Stack](#1-technology-stack)
2. [Why Node.js + Express](#2-why-nodejs--express)
3. [Libraries & Dependencies](#3-libraries--dependencies)
4. [Project Structure](#4-project-structure)
5. [Service Architecture](#5-service-architecture)
6. [API Routes](#6-api-routes)
7. [Database Schema](#7-database-schema)
8. [Authentication & Authorization](#8-authentication--authorization)
9. [Error Handling](#9-error-handling)
10. [Logging & Monitoring](#10-logging--monitoring)
11. [Testing Strategy](#11-testing-strategy)
12. [Best Practices](#12-best-practices)

---

## 1. Technology Stack

### Core Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| **Node.js** | 20 LTS | Runtime environment |
| **TypeScript** | 5.x | Type safety, better DX |
| **Express.js** | 4.x | HTTP framework |
| **PostgreSQL** | 15+ | Primary database |
| **Redis** | 7.x | Caching, sessions, pub/sub |
| **Kafka** | 3.x | Event streaming |
| **Elasticsearch** | 8.x | Logs, full-text search |
| **ClickHouse** | 23.x | Time-series metrics |

### Why TypeScript?

- **Type Safety**: Catch errors at compile time
- **Better IDE Support**: IntelliSense, refactoring
- **Self-Documenting**: Types serve as documentation
- **Enterprise Ready**: Better for large codebases
- **Team Scalability**: Easier onboarding

---

## 2. Why Node.js + Express

### Advantages for This Project

| Factor | Node.js Benefits |
|--------|------------------|
| **Real-time** | Native WebSocket support, event-driven architecture |
| **JSON APIs** | Native JSON handling, perfect for REST APIs |
| **Ecosystem** | Largest package ecosystem (npm) |
| **Team Skills** | Wide availability of developers |
| **Microservices** | Lightweight, fast startup times |
| **AI Integration** | Easy HTTP calls to AI services |
| **Streaming** | Excellent for streaming AI responses |

### When to Consider Alternatives

| Scenario | Better Choice |
|----------|---------------|
| CPU-intensive ML inference | Python |
| High-performance K8s agent | Go |
| Complex data processing | Go/Rust |

### Our Approach: Hybrid

```
┌─────────────────────────────────────────────────────────────────┐
│                    BACKEND SERVICES                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Node.js/TypeScript (Main Services)                             │
│  ├── auth-service                                               │
│  ├── core-api-service                                           │
│  ├── integration-service                                        │
│  ├── realtime-service (WebSocket)                               │
│  ├── notification-service                                       │
│  ├── automation-engine                                          │
│  ├── incident-service                                           │
│  └── deploy-service                                             │
│                                                                 │
│  Python (AI/ML Services)                                        │
│  ├── ai-orchestrator                                            │
│  ├── llm-gateway                                                │
│  └── ml-models                                                  │
│                                                                 │
│  Go (Performance-Critical)                                      │
│  └── k8s-agent (deployed in customer clusters)                  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Libraries & Dependencies

### Core Dependencies

```json
{
  "dependencies": {
    // Core Framework
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "helmet": "^7.1.0",
    "compression": "^1.7.4",
    
    // TypeScript Runtime
    "typescript": "^5.3.0",
    "ts-node": "^10.9.2",
    "tsconfig-paths": "^4.2.0",
    
    // Database
    "pg": "^8.11.3",
    "pg-pool": "^3.6.1",
    "prisma": "^5.7.0",
    "@prisma/client": "^5.7.0",
    
    // Redis
    "ioredis": "^5.3.2",
    
    // Kafka
    "kafkajs": "^2.2.4",
    
    // Authentication
    "jsonwebtoken": "^9.0.2",
    "bcryptjs": "^2.4.3",
    "passport": "^0.7.0",
    "passport-jwt": "^4.0.1",
    "passport-saml": "^3.2.4",
    "openid-client": "^5.6.1",
    
    // Validation
    "zod": "^3.22.4",
    "express-validator": "^7.0.1",
    
    // API Documentation
    "swagger-jsdoc": "^6.2.8",
    "swagger-ui-express": "^5.0.0",
    
    // HTTP Client
    "axios": "^1.6.2",
    "axios-retry": "^4.0.0",
    
    // WebSocket
    "socket.io": "^4.7.2",
    
    // Job Queue
    "bullmq": "^5.1.0",
    
    // Logging
    "pino": "^8.17.0",
    "pino-pretty": "^10.3.0",
    
    // Monitoring
    "prom-client": "^15.1.0",
    "@opentelemetry/api": "^1.7.0",
    "@opentelemetry/sdk-node": "^0.45.0",
    
    // Utilities
    "lodash": "^4.17.21",
    "uuid": "^9.0.1",
    "date-fns": "^3.0.0",
    "nanoid": "^5.0.4",
    
    // Security
    "rate-limiter-flexible": "^4.0.0",
    "express-rate-limit": "^7.1.5",
    "hpp": "^0.2.3",
    "xss-clean": "^0.1.4"
  }
}
```

### Development Dependencies

```json
{
  "devDependencies": {
    // TypeScript
    "@types/node": "^20.10.0",
    "@types/express": "^4.17.21",
    "@types/cors": "^2.8.17",
    "@types/compression": "^1.7.5",
    "@types/bcryptjs": "^2.4.6",
    "@types/jsonwebtoken": "^9.0.5",
    "@types/passport": "^1.0.16",
    "@types/passport-jwt": "^4.0.1",
    "@types/lodash": "^4.14.202",
    "@types/uuid": "^9.0.7",
    
    // Testing
    "jest": "^29.7.0",
    "@types/jest": "^29.5.11",
    "ts-jest": "^29.1.1",
    "supertest": "^6.3.3",
    "@types/supertest": "^6.0.2",
    
    // Linting & Formatting
    "eslint": "^8.56.0",
    "@typescript-eslint/eslint-plugin": "^6.15.0",
    "@typescript-eslint/parser": "^6.15.0",
    "prettier": "^3.1.1",
    "eslint-config-prettier": "^9.1.0",
    
    // Development
    "nodemon": "^3.0.2",
    "concurrently": "^8.2.2",
    "dotenv": "^16.3.1",
    
    // Database
    "prisma": "^5.7.0",
    
    // Git Hooks
    "husky": "^8.0.3",
    "lint-staged": "^15.2.0"
  }
}
```

### Library Purpose Reference

| Library | Category | Purpose | Usage |
|---------|----------|---------|-------|
| `express` | Framework | HTTP server, routing | Main web framework |
| `helmet` | Security | HTTP security headers | Middleware for all routes |
| `cors` | Security | Cross-origin requests | Allow frontend domains |
| `compression` | Performance | Gzip responses | Reduce payload size |
| `prisma` | Database | ORM, migrations | All database operations |
| `ioredis` | Cache | Redis client | Caching, sessions, pub/sub |
| `kafkajs` | Events | Kafka client | Event publishing/consuming |
| `jsonwebtoken` | Auth | JWT handling | Token generation/verification |
| `passport` | Auth | Authentication | SSO, SAML, OAuth |
| `zod` | Validation | Schema validation | Request validation |
| `socket.io` | Real-time | WebSocket server | Live updates, streaming |
| `bullmq` | Jobs | Background jobs | Async task processing |
| `pino` | Logging | Structured logging | Application logs |
| `prom-client` | Metrics | Prometheus metrics | Monitoring |
| `axios` | HTTP | HTTP client | External API calls |

---

## 4. Project Structure

### Monorepo Structure (Recommended for Enterprise)

```
devops-ai-platform/
├── apps/
│   ├── api-gateway/                    # API Gateway service
│   ├── auth-service/                   # Authentication service
│   ├── core-api/                       # Core API service
│   ├── integration-service/            # Integration management
│   ├── realtime-service/               # WebSocket service
│   ├── automation-engine/              # Automation execution
│   ├── incident-service/               # Incident management
│   ├── deploy-service/                 # Deployment management
│   ├── cost-service/                   # Cost analysis
│   ├── security-service/               # Security scanning
│   └── notification-service/           # Notifications
│
├── packages/
│   ├── shared/                         # Shared utilities
│   │   ├── src/
│   │   │   ├── types/                  # Shared TypeScript types
│   │   │   ├── utils/                  # Common utilities
│   │   │   ├── constants/              # Shared constants
│   │   │   └── validators/             # Shared validators
│   │   └── package.json
│   │
│   ├── database/                       # Database package
│   │   ├── prisma/
│   │   │   ├── schema.prisma           # Prisma schema
│   │   │   └── migrations/             # Database migrations
│   │   ├── src/
│   │   │   └── client.ts               # Prisma client export
│   │   └── package.json
│   │
│   ├── events/                         # Event definitions
│   │   ├── src/
│   │   │   ├── types/                  # Event type definitions
│   │   │   ├── producers/              # Kafka producers
│   │   │   └── consumers/              # Kafka consumers
│   │   └── package.json
│   │
│   └── logger/                         # Logging package
│       ├── src/
│       │   └── index.ts                # Logger configuration
│       └── package.json
│
├── infrastructure/
│   ├── terraform/                      # Infrastructure as Code
│   ├── kubernetes/                     # K8s manifests
│   └── docker/                         # Dockerfiles
│
├── docs/                               # Documentation
├── scripts/                            # Build/deploy scripts
├── package.json                        # Root package.json
├── turbo.json                          # Turborepo config
├── tsconfig.base.json                  # Base TypeScript config
└── .env.example                        # Environment template
```

### Single Service Structure (core-api example)

```
apps/core-api/
├── src/
│   ├── index.ts                        # Application entry point
│   ├── app.ts                          # Express app configuration
│   ├── server.ts                       # Server startup
│   │
│   ├── config/                         # Configuration
│   │   ├── index.ts                    # Config aggregator
│   │   ├── database.ts                 # Database config
│   │   ├── redis.ts                    # Redis config
│   │   ├── kafka.ts                    # Kafka config
│   │   └── constants.ts                # App constants
│   │
│   ├── api/                            # API Layer
│   │   ├── routes/                     # Route definitions
│   │   │   ├── index.ts                # Route aggregator
│   │   │   ├── health.routes.ts        # Health check routes
│   │   │   ├── auth.routes.ts          # Auth routes
│   │   │   ├── users.routes.ts         # User routes
│   │   │   ├── organizations.routes.ts # Organization routes
│   │   │   ├── workspaces.routes.ts    # Workspace routes
│   │   │   ├── services.routes.ts      # Service catalog routes
│   │   │   ├── incidents.routes.ts     # Incident routes
│   │   │   ├── deployments.routes.ts   # Deployment routes
│   │   │   ├── integrations.routes.ts  # Integration routes
│   │   │   ├── automations.routes.ts   # Automation routes
│   │   │   ├── ai.routes.ts            # AI chat routes
│   │   │   └── admin.routes.ts         # Admin routes
│   │   │
│   │   ├── controllers/                # Request handlers
│   │   │   ├── auth.controller.ts
│   │   │   ├── users.controller.ts
│   │   │   ├── organizations.controller.ts
│   │   │   ├── workspaces.controller.ts
│   │   │   ├── services.controller.ts
│   │   │   ├── incidents.controller.ts
│   │   │   ├── deployments.controller.ts
│   │   │   ├── integrations.controller.ts
│   │   │   ├── automations.controller.ts
│   │   │   └── ai.controller.ts
│   │   │
│   │   ├── middlewares/                # Express middlewares
│   │   │   ├── auth.middleware.ts      # Authentication
│   │   │   ├── rbac.middleware.ts      # Authorization
│   │   │   ├── validate.middleware.ts  # Request validation
│   │   │   ├── rateLimit.middleware.ts # Rate limiting
│   │   │   ├── audit.middleware.ts     # Audit logging
│   │   │   ├── error.middleware.ts     # Error handling
│   │   │   └── requestId.middleware.ts # Request ID
│   │   │
│   │   └── validators/                 # Request validators
│   │       ├── auth.validator.ts
│   │       ├── users.validator.ts
│   │       ├── organizations.validator.ts
│   │       ├── workspaces.validator.ts
│   │       ├── services.validator.ts
│   │       ├── incidents.validator.ts
│   │       ├── deployments.validator.ts
│   │       ├── integrations.validator.ts
│   │       └── automations.validator.ts
│   │
│   ├── services/                       # Business Logic Layer
│   │   ├── auth.service.ts
│   │   ├── users.service.ts
│   │   ├── organizations.service.ts
│   │   ├── workspaces.service.ts
│   │   ├── services.service.ts
│   │   ├── incidents.service.ts
│   │   ├── deployments.service.ts
│   │   ├── integrations.service.ts
│   │   ├── automations.service.ts
│   │   ├── ai.service.ts
│   │   ├── notification.service.ts
│   │   └── audit.service.ts
│   │
│   ├── repositories/                   # Data Access Layer
│   │   ├── base.repository.ts          # Base repository
│   │   ├── users.repository.ts
│   │   ├── organizations.repository.ts
│   │   ├── workspaces.repository.ts
│   │   ├── services.repository.ts
│   │   ├── incidents.repository.ts
│   │   ├── deployments.repository.ts
│   │   ├── integrations.repository.ts
│   │   └── automations.repository.ts
│   │
│   ├── events/                         # Event Handlers
│   │   ├── producers/
│   │   │   ├── incident.producer.ts
│   │   │   ├── deployment.producer.ts
│   │   │   └── audit.producer.ts
│   │   │
│   │   └── consumers/
│   │       ├── integration.consumer.ts
│   │       └── notification.consumer.ts
│   │
│   ├── jobs/                           # Background Jobs
│   │   ├── queues.ts                   # Queue definitions
│   │   ├── workers/
│   │   │   ├── sync.worker.ts
│   │   │   ├── cleanup.worker.ts
│   │   │   └── report.worker.ts
│   │   └── schedulers/
│   │       ├── cost-sync.scheduler.ts
│   │       └── health-check.scheduler.ts
│   │
│   ├── integrations/                   # External Integrations
│   │   ├── connectors/
│   │   │   ├── base.connector.ts
│   │   │   ├── github.connector.ts
│   │   │   ├── aws.connector.ts
│   │   │   ├── kubernetes.connector.ts
│   │   │   ├── datadog.connector.ts
│   │   │   └── slack.connector.ts
│   │   │
│   │   └── webhooks/
│   │       ├── github.webhook.ts
│   │       ├── pagerduty.webhook.ts
│   │       └── slack.webhook.ts
│   │
│   ├── utils/                          # Utilities
│   │   ├── crypto.ts                   # Encryption utilities
│   │   ├── date.ts                     # Date utilities
│   │   ├── pagination.ts               # Pagination helpers
│   │   ├── response.ts                 # Response formatters
│   │   └── errors.ts                   # Custom errors
│   │
│   └── types/                          # TypeScript Types
│       ├── express.d.ts                # Express type extensions
│       ├── api.types.ts                # API types
│       ├── domain.types.ts             # Domain types
│       └── integration.types.ts        # Integration types
│
├── tests/                              # Tests
│   ├── unit/
│   │   ├── services/
│   │   └── utils/
│   ├── integration/
│   │   ├── api/
│   │   └── database/
│   └── e2e/
│       └── scenarios/
│
├── Dockerfile                          # Docker build
├── docker-compose.yml                  # Local development
├── package.json                        # Package config
├── tsconfig.json                       # TypeScript config
├── jest.config.js                      # Jest config
├── .env.example                        # Environment template
└── README.md                           # Service documentation
```

---

## 5. Service Architecture

### Layered Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT REQUEST                                 │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              MIDDLEWARE LAYER                               │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐   │
│  │Request  │→│  Auth   │→│  RBAC   │→│Validate │→│  Rate   │→│  Audit  │   │
│  │   ID    │ │         │ │         │ │         │ │  Limit  │ │         │   │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              ROUTES LAYER                                   │
│                    Define endpoints, map to controllers                     │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            CONTROLLER LAYER                                 │
│          Handle HTTP request/response, call services, format output         │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                             SERVICE LAYER                                   │
│                 Business logic, orchestration, validation                   │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                    ┌─────────────────┼─────────────────┐
                    │                 │                 │
                    ▼                 ▼                 ▼
┌─────────────────────────┐ ┌─────────────────┐ ┌─────────────────────────┐
│    REPOSITORY LAYER     │ │   EVENT LAYER   │ │   INTEGRATION LAYER     │
│   Database operations   │ │  Kafka produce  │ │   External API calls    │
└─────────────────────────┘ └─────────────────┘ └─────────────────────────┘
                    │                 │                 │
                    ▼                 ▼                 ▼
┌─────────────────────────┐ ┌─────────────────┐ ┌─────────────────────────┐
│       PostgreSQL        │ │      Kafka      │ │    External Services    │
│        + Redis          │ │                 │ │  (AWS, GitHub, etc.)    │
└─────────────────────────┘ └─────────────────┘ └─────────────────────────┘
```

### Request Flow Example

```
User Request: POST /api/v1/incidents
─────────────────────────────────────────────────────────────────────────────

1. API Gateway
   └── Rate limiting, SSL termination, routing

2. Middleware Chain
   ├── requestId.middleware.ts    → Attach unique request ID
   ├── auth.middleware.ts         → Verify JWT, attach user to request
   ├── rbac.middleware.ts         → Check user has 'incident:create' permission
   ├── validate.middleware.ts     → Validate request body against schema
   └── audit.middleware.ts        → Log the incoming request

3. Router
   └── incidents.routes.ts        → Route to controller

4. Controller
   └── incidents.controller.ts
       ├── Extract validated data from request
       ├── Call service layer
       ├── Format response
       └── Handle errors

5. Service
   └── incidents.service.ts
       ├── Business validation
       ├── Orchestrate operations
       ├── Call repository to save
       ├── Publish event to Kafka
       └── Return result

6. Repository
   └── incidents.repository.ts
       ├── Use Prisma client
       └── Execute database query

7. Events
   └── incident.producer.ts
       └── Publish 'IncidentCreated' to Kafka

8. Response flows back through layers
```

---

*Continued in 02-BACKEND-ARCHITECTURE-PART2.md*
