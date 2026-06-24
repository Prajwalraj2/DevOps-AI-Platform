# Backend Architecture - Part 4: Auth, Error Handling & Best Practices

## 8. Authentication & Authorization

### Authentication Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         AUTHENTICATION FLOWS                               │
└─────────────────────────────────────────────────────────────────────────────┘

1. EMAIL/PASSWORD LOGIN
═══════════════════════════════════════════════════════════════════════════════

   Client                    Backend                    Database
      │                         │                          │
      │  POST /auth/login       │                          │
      │  {email, password}      │                          │
      │ ───────────────────────>│                          │
      │                         │  Find user by email      │
      │                         │ ────────────────────────>│
      │                         │                          │
      │                         │<─────────────────────────│
      │                         │                          │
      │                         │  Verify password hash    │
      │                         │  (bcrypt.compare)        │
      │                         │                          │
      │                         │  Generate tokens         │
      │                         │  - Access token (15min)  │
      │                         │  - Refresh token (7d)    │
      │                         │                          │
      │                         │  Save session            │
      │                         │ ────────────────────────>│
      │                         │                          │
      │  { accessToken,         │                          │
      │    refreshToken,        │                          │
      │    user }               │                          │
      │<─────────────────────── │                          │

2. SSO/SAML LOGIN
═══════════════════════════════════════════════════════════════════════════════

   Client        Backend           IdP (Okta/Azure AD)      Database
      │             │                     │                    │
      │  GET /auth/sso/okta               │                    │
      │ ──────────────>│                  │                    │
      │                │  Generate SAML   │                    │
      │                │  AuthnRequest    │                    │
      │                │                  │                    │
      │  302 Redirect to IdP              │                    │
      │<───────────────│                  │                    │
      │                                   │                    │
      │  User authenticates at IdP        │                    │
      │ ─────────────────────────────────>│                    │
      │                                   │                    │
      │  POST /auth/saml/callback         │                    │
      │  (SAML Assertion)                 │                    │
      │ ──────────────>│                  │                    │
      │                │  Validate        │                    │
      │                │  SAML assertion  │                    │
      │                │                  │                    │
      │                │  Find/create user│                    │
      │                │ ─────────────────────────────────────>│
      │                │                  │                    │
      │  { tokens }    │                  │                    │
      │<───────────────│                  │                    │

3. TOKEN REFRESH
═══════════════════════════════════════════════════════════════════════════════

   Client                    Backend                    Redis
      │                         │                         │
      │  POST /auth/refresh     │                         │
      │  {refreshToken}         │                         │
      │ ───────────────────────>│                         │
      │                         │  Verify refresh token   │
      │                         │  Check not revoked      │
      │                         │ ───────────────────────>│
      │                         │                         │
      │                         │  Generate new tokens    │
      │                         │  Rotate refresh token   │
      │                         │                         │
      │  { accessToken,         │                         │
      │    refreshToken }       │                         │
      │<─────────────────────── │                         │
```

### JWT Token Structure

```typescript
// Access Token Payload
{
  "sub": "user_abc123",              // User ID
  "email": "user@company.com",
  "org_id": "org_xyz789",            // Current organization
  "org_role": "admin",               // Role in organization
  "workspaces": {                    // Workspace access
    "ws_123": "operator",
    "ws_456": "viewer"
  },
  "iat": 1704067200,                 // Issued at
  "exp": 1704068100,                 // Expires (15 min)
  "iss": "devops-ai-platform",       // Issuer
  "aud": "devops-ai-api"             // Audience
}
```

### RBAC Implementation

```typescript
// src/api/middlewares/rbac.middleware.ts

import { Request, Response, NextFunction } from 'express';
import { ForbiddenError } from '@/utils/errors';

type Permission = 
  | 'org:read' | 'org:write' | 'org:delete'
  | 'workspace:read' | 'workspace:write' | 'workspace:delete'
  | 'incident:read' | 'incident:write' | 'incident:resolve'
  | 'deployment:read' | 'deployment:trigger' | 'deployment:rollback'
  | 'automation:read' | 'automation:write' | 'automation:execute'
  | 'integration:read' | 'integration:write'
  | 'user:read' | 'user:write';

const rolePermissions: Record<string, Permission[]> = {
  owner: ['*'], // All permissions
  admin: [
    'org:read', 'org:write',
    'workspace:read', 'workspace:write', 'workspace:delete',
    'incident:read', 'incident:write', 'incident:resolve',
    'deployment:read', 'deployment:trigger', 'deployment:rollback',
    'automation:read', 'automation:write', 'automation:execute',
    'integration:read', 'integration:write',
    'user:read', 'user:write'
  ],
  operator: [
    'workspace:read',
    'incident:read', 'incident:write', 'incident:resolve',
    'deployment:read', 'deployment:trigger', 'deployment:rollback',
    'automation:read', 'automation:execute',
    'integration:read'
  ],
  developer: [
    'workspace:read',
    'incident:read',
    'deployment:read', 'deployment:trigger',
    'automation:read'
  ],
  viewer: [
    'workspace:read',
    'incident:read',
    'deployment:read',
    'automation:read'
  ]
};

export function requirePermission(...requiredPermissions: Permission[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) {
      throw new ForbiddenError('Not authenticated');
    }

    const userPermissions = getUserPermissions(user, req.params.workspaceId);
    
    const hasPermission = requiredPermissions.every(perm => 
      userPermissions.includes('*') || userPermissions.includes(perm)
    );

    if (!hasPermission) {
      throw new ForbiddenError('Insufficient permissions');
    }

    next();
  };
}

function getUserPermissions(user: User, workspaceId?: string): Permission[] {
  // Check org-level role first
  if (user.orgRole === 'owner' || user.orgRole === 'admin') {
    return rolePermissions[user.orgRole];
  }

  // Check workspace-level role
  if (workspaceId && user.workspaces[workspaceId]) {
    return rolePermissions[user.workspaces[workspaceId]];
  }

  return [];
}
```

---

## 9. Error Handling

### Custom Error Classes

```typescript
// src/utils/errors.ts

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;
  public readonly details?: any;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    isOperational = true,
    details?: any
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    this.details = details;

    Error.captureStackTrace(this, this.constructor);
  }
}

// 400 Bad Request
export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: any) {
    super(message, 400, 'BAD_REQUEST', true, details);
  }
}

// 401 Unauthorized
export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED', true);
  }
}

// 403 Forbidden
export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(message, 403, 'FORBIDDEN', true);
  }
}

// 404 Not Found
export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND', true);
  }
}

// 409 Conflict
export class ConflictError extends AppError {
  constructor(message = 'Resource already exists') {
    super(message, 409, 'CONFLICT', true);
  }
}

// 422 Validation Error
export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details?: any) {
    super(message, 422, 'VALIDATION_ERROR', true, details);
  }
}

// 429 Rate Limit
export class RateLimitError extends AppError {
  constructor(message = 'Too many requests') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED', true);
  }
}

// 500 Internal Error
export class InternalError extends AppError {
  constructor(message = 'Internal server error') {
    super(message, 500, 'INTERNAL_ERROR', false);
  }
}

// 503 Service Unavailable
export class ServiceUnavailableError extends AppError {
  constructor(message = 'Service temporarily unavailable') {
    super(message, 503, 'SERVICE_UNAVAILABLE', true);
  }
}
```

### Global Error Handler

```typescript
// src/api/middlewares/error.middleware.ts

import { Request, Response, NextFunction } from 'express';
import { AppError } from '@/utils/errors';
import { logger } from '@/utils/logger';
import { Prisma } from '@prisma/client';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) {
  // Log the error
  logger.error({
    err,
    requestId: req.id,
    method: req.method,
    url: req.url,
    userId: req.user?.id
  });

  // Handle known operational errors
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details
      },
      meta: {
        requestId: req.id,
        timestamp: new Date().toISOString()
      }
    });
  }

  // Handle Prisma errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return handlePrismaError(err, req, res);
  }

  // Handle validation errors (Zod)
  if (err.name === 'ZodError') {
    return res.status(422).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: err.errors
      },
      meta: {
        requestId: req.id,
        timestamp: new Date().toISOString()
      }
    });
  }

  // Unknown errors - don't expose details in production
  const message = process.env.NODE_ENV === 'production' 
    ? 'Internal server error' 
    : err.message;

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message
    },
    meta: {
      requestId: req.id,
      timestamp: new Date().toISOString()
    }
  });
}

function handlePrismaError(
  err: Prisma.PrismaClientKnownRequestError,
  req: Request,
  res: Response
) {
  switch (err.code) {
    case 'P2002': // Unique constraint
      return res.status(409).json({
        success: false,
        error: {
          code: 'CONFLICT',
          message: 'Resource already exists',
          details: { field: err.meta?.target }
        },
        meta: { requestId: req.id }
      });

    case 'P2025': // Record not found
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Resource not found'
        },
        meta: { requestId: req.id }
      });

    default:
      return res.status(500).json({
        success: false,
        error: {
          code: 'DATABASE_ERROR',
          message: 'Database operation failed'
        },
        meta: { requestId: req.id }
      });
  }
}
```

---

## 10. Logging & Monitoring

### Structured Logging with Pino

```typescript
// src/utils/logger.ts

import pino from 'pino';

const isDevelopment = process.env.NODE_ENV === 'development';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  
  // Pretty print in development
  transport: isDevelopment ? {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'SYS:standard',
      ignore: 'pid,hostname'
    }
  } : undefined,

  // Base fields included in every log
  base: {
    service: process.env.SERVICE_NAME || 'core-api',
    version: process.env.APP_VERSION || '1.0.0',
    env: process.env.NODE_ENV
  },

  // Customize serializers
  serializers: {
    req: (req) => ({
      id: req.id,
      method: req.method,
      url: req.url,
      userId: req.user?.id
    }),
    res: (res) => ({
      statusCode: res.statusCode
    }),
    err: pino.stdSerializers.err
  },

  // Redact sensitive fields
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'password',
      'accessToken',
      'refreshToken',
      'apiKey',
      '*.password',
      '*.token'
    ],
    censor: '[REDACTED]'
  }
});

// Create child logger with request context
export function createRequestLogger(requestId: string, userId?: string) {
  return logger.child({ requestId, userId });
}
```

### Request Logging Middleware

```typescript
// src/api/middlewares/requestLogger.middleware.ts

import { Request, Response, NextFunction } from 'express';
import { logger } from '@/utils/logger';
import { nanoid } from 'nanoid';

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  // Generate unique request ID
  req.id = req.headers['x-request-id'] as string || nanoid();
  res.setHeader('x-request-id', req.id);

  // Start time
  const startTime = Date.now();

  // Log request
  logger.info({
    type: 'request',
    requestId: req.id,
    method: req.method,
    url: req.url,
    userAgent: req.headers['user-agent'],
    ip: req.ip
  });

  // Log response when finished
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    
    logger.info({
      type: 'response',
      requestId: req.id,
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration,
      userId: req.user?.id
    });
  });

  next();
}
```

### Prometheus Metrics

```typescript
// src/utils/metrics.ts

import client from 'prom-client';

// Enable default metrics
client.collectDefaultMetrics({
  prefix: 'devopsai_'
});

// HTTP request duration
export const httpRequestDuration = new client.Histogram({
  name: 'devopsai_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5]
});

// HTTP request total
export const httpRequestTotal = new client.Counter({
  name: 'devopsai_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

// Active WebSocket connections
export const wsConnectionsGauge = new client.Gauge({
  name: 'devopsai_websocket_connections',
  help: 'Number of active WebSocket connections'
});

// Database query duration
export const dbQueryDuration = new client.Histogram({
  name: 'devopsai_db_query_duration_seconds',
  help: 'Duration of database queries',
  labelNames: ['operation', 'table'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1]
});

// AI request duration
export const aiRequestDuration = new client.Histogram({
  name: 'devopsai_ai_request_duration_seconds',
  help: 'Duration of AI/LLM requests',
  labelNames: ['model', 'type'],
  buckets: [0.5, 1, 2, 5, 10, 30, 60]
});

// Kafka message processing
export const kafkaMessageProcessed = new client.Counter({
  name: 'devopsai_kafka_messages_processed_total',
  help: 'Total Kafka messages processed',
  labelNames: ['topic', 'status']
});

// Export registry
export const metricsRegistry = client.register;
```

---

## 11. Testing Strategy

### Testing Pyramid

```
                    ┌───────────────┐
                    │     E2E       │  ~10%
                    │    Tests      │  (Critical paths)
                    └───────────────┘
               ┌────────────────────────┐
               │    Integration Tests   │  ~20%
               │   (API, Database)      │
               └────────────────────────┘
          ┌───────────────────────────────────┐
          │          Unit Tests               │  ~70%
          │  (Services, Utils, Validators)    │
          └───────────────────────────────────┘
```

### Unit Test Example

```typescript
// src/services/__tests__/incidents.service.test.ts

import { IncidentsService } from '../incidents.service';
import { prismaMock } from '@/tests/mocks/prisma';
import { kafkaMock } from '@/tests/mocks/kafka';

describe('IncidentsService', () => {
  let service: IncidentsService;

  beforeEach(() => {
    service = new IncidentsService(prismaMock, kafkaMock);
  });

  describe('createIncident', () => {
    it('should create an incident with correct data', async () => {
      const input = {
        title: 'Database connection timeout',
        severity: 'HIGH',
        organizationId: 'org_123'
      };

      prismaMock.incident.create.mockResolvedValue({
        id: 'inc_456',
        number: 1,
        ...input,
        status: 'TRIGGERED',
        triggeredAt: new Date()
      });

      const result = await service.createIncident(input);

      expect(result.id).toBe('inc_456');
      expect(result.status).toBe('TRIGGERED');
      expect(prismaMock.incident.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          title: input.title,
          severity: input.severity
        })
      });
    });

    it('should publish IncidentCreated event', async () => {
      const input = {
        title: 'Test incident',
        severity: 'LOW',
        organizationId: 'org_123'
      };

      prismaMock.incident.create.mockResolvedValue({
        id: 'inc_789',
        number: 2,
        ...input
      });

      await service.createIncident(input);

      expect(kafkaMock.publish).toHaveBeenCalledWith(
        'events.incidents',
        expect.objectContaining({
          type: 'IncidentCreated',
          payload: expect.objectContaining({
            incidentId: 'inc_789'
          })
        })
      );
    });
  });

  describe('resolveIncident', () => {
    it('should update status to RESOLVED', async () => {
      const incidentId = 'inc_123';
      
      prismaMock.incident.update.mockResolvedValue({
        id: incidentId,
        status: 'RESOLVED',
        resolvedAt: new Date()
      });

      const result = await service.resolveIncident(incidentId);

      expect(result.status).toBe('RESOLVED');
      expect(result.resolvedAt).toBeDefined();
    });
  });
});
```

### Integration Test Example

```typescript
// src/tests/integration/api/incidents.test.ts

import request from 'supertest';
import { app } from '@/app';
import { prisma } from '@/db';
import { generateTestToken } from '@/tests/utils/auth';

describe('Incidents API', () => {
  let authToken: string;
  let orgId: string;

  beforeAll(async () => {
    // Setup test organization and user
    const org = await prisma.organization.create({
      data: { name: 'Test Org', slug: 'test-org' }
    });
    orgId = org.id;

    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User'
      }
    });

    await prisma.organizationMember.create({
      data: {
        organizationId: orgId,
        userId: user.id,
        role: 'ADMIN'
      }
    });

    authToken = generateTestToken(user.id, orgId);
  });

  afterAll(async () => {
    await prisma.organization.delete({ where: { id: orgId } });
    await prisma.$disconnect();
  });

  describe('POST /api/v1/incidents', () => {
    it('should create a new incident', async () => {
      const response = await request(app)
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Test Incident',
          severity: 'HIGH'
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe('Test Incident');
      expect(response.body.data.status).toBe('TRIGGERED');
    });

    it('should return 401 without auth token', async () => {
      const response = await request(app)
        .post('/api/v1/incidents')
        .send({ title: 'Test' });

      expect(response.status).toBe(401);
    });

    it('should return 422 for invalid data', async () => {
      const response = await request(app)
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: '', // Empty title
          severity: 'INVALID'
        });

      expect(response.status).toBe(422);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/incidents', () => {
    it('should list incidents with pagination', async () => {
      // Create test incidents
      await prisma.incident.createMany({
        data: [
          { organizationId: orgId, number: 1, title: 'Incident 1', severity: 'LOW', status: 'TRIGGERED' },
          { organizationId: orgId, number: 2, title: 'Incident 2', severity: 'HIGH', status: 'TRIGGERED' }
        ]
      });

      const response = await request(app)
        .get('/api/v1/incidents')
        .set('Authorization', `Bearer ${authToken}`)
        .query({ page: 1, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.pagination.total).toBe(2);
    });
  });
});
```

---

## 12. Best Practices

### Code Organization Rules

```
1. SINGLE RESPONSIBILITY
   - Each file/class has one purpose
   - Controllers only handle HTTP
   - Services contain business logic
   - Repositories handle data access

2. DEPENDENCY INJECTION
   - Inject dependencies through constructors
   - Makes testing easier
   - Enables loose coupling

3. CONFIGURATION
   - All config from environment variables
   - Validate config at startup
   - Never commit secrets

4. ERROR HANDLING
   - Use custom error classes
   - Always catch async errors
   - Log with context

5. VALIDATION
   - Validate all input at boundaries
   - Use Zod schemas
   - Return helpful error messages

6. SECURITY
   - Validate and sanitize all input
   - Use parameterized queries (Prisma handles this)
   - Rate limit all endpoints
   - Audit sensitive operations
```

### Request Handler Pattern

```typescript
// Standard controller method pattern

export class IncidentsController {
  constructor(private readonly incidentsService: IncidentsService) {}

  // GET /incidents
  list = async (req: Request, res: Response) => {
    const { page = 1, limit = 20, status, severity } = req.query;
    
    const result = await this.incidentsService.list({
      organizationId: req.user.orgId,
      page: Number(page),
      limit: Number(limit),
      filters: { status, severity }
    });

    return res.json({
      success: true,
      data: result.data,
      pagination: result.pagination,
      meta: { requestId: req.id }
    });
  };

  // POST /incidents
  create = async (req: Request, res: Response) => {
    const incident = await this.incidentsService.create({
      ...req.body,
      organizationId: req.user.orgId,
      createdById: req.user.id
    });

    return res.status(201).json({
      success: true,
      data: incident,
      meta: { requestId: req.id }
    });
  };

  // GET /incidents/:id
  getById = async (req: Request, res: Response) => {
    const incident = await this.incidentsService.getById(
      req.params.id,
      req.user.orgId
    );

    if (!incident) {
      throw new NotFoundError('Incident');
    }

    return res.json({
      success: true,
      data: incident,
      meta: { requestId: req.id }
    });
  };
}
```

### Environment Variables

```bash
# .env.example

# Server
NODE_ENV=development
PORT=3000
SERVICE_NAME=core-api
APP_VERSION=1.0.0

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/devopsai
DATABASE_POOL_MIN=2
DATABASE_POOL_MAX=10

# Redis
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=

# Kafka
KAFKA_BROKERS=localhost:9092
KAFKA_CLIENT_ID=core-api
KAFKA_GROUP_ID=core-api-group

# JWT
JWT_SECRET=your-super-secret-key-min-32-chars
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Encryption
ENCRYPTION_KEY=your-32-char-encryption-key-here

# External Services
AI_SERVICE_URL=http://ai-orchestrator:8000
INTEGRATION_SERVICE_URL=http://integration-service:3001

# OAuth Providers
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Logging
LOG_LEVEL=info

# Rate Limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100

# CORS
CORS_ORIGINS=http://localhost:3000,https://app.devopsai.com
```

### Health Check Implementation

```typescript
// src/api/routes/health.routes.ts

import { Router } from 'express';
import { prisma } from '@/db';
import { redis } from '@/cache';
import { kafka } from '@/events';

const router = Router();

// Basic health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Readiness probe - check all dependencies
router.get('/health/ready', async (req, res) => {
  const checks = {
    database: false,
    redis: false,
    kafka: false
  };

  try {
    // Check database
    await prisma.$queryRaw`SELECT 1`;
    checks.database = true;
  } catch (e) {
    // Database check failed
  }

  try {
    // Check Redis
    await redis.ping();
    checks.redis = true;
  } catch (e) {
    // Redis check failed
  }

  try {
    // Check Kafka
    const admin = kafka.admin();
    await admin.connect();
    await admin.disconnect();
    checks.kafka = true;
  } catch (e) {
    // Kafka check failed
  }

  const isReady = Object.values(checks).every(Boolean);
  
  res.status(isReady ? 200 : 503).json({
    status: isReady ? 'ready' : 'not_ready',
    checks,
    timestamp: new Date().toISOString()
  });
});

// Liveness probe - basic check that process is alive
router.get('/health/live', (req, res) => {
  res.json({ status: 'alive', timestamp: new Date().toISOString() });
});

export default router;
```

---

## Summary

This backend architecture provides:

1. **Scalability**: Microservices, event-driven, horizontal scaling
2. **Reliability**: Error handling, health checks, graceful degradation
3. **Security**: JWT auth, RBAC, encryption, audit logging
4. **Observability**: Structured logging, metrics, tracing
5. **Maintainability**: Clean architecture, TypeScript, testing
6. **Developer Experience**: Clear structure, documentation, tooling

### Next Steps

1. **Frontend Deep Dive** - React architecture, state management
2. **AI Engine Deep Dive** - Agent framework, LLM integration
3. **Integration Framework** - Connector SDK, webhook handling
4. **Deployment** - Kubernetes manifests, CI/CD pipelines

---

*Document Version: 1.0*
*Last Updated: June 2026*
