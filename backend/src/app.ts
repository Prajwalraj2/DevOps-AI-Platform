import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import hpp from 'hpp';
import swaggerUi from 'swagger-ui-express';

import { env } from './config/env';
import { morganMiddleware } from './config/logger';
import { rateLimiter } from './middleware/rate-limiter';
import { errorHandler } from './middleware/error-handler';
import { notFoundHandler } from './middleware/not-found';
import { requestId } from './middleware/request-id';
import { swaggerSpec } from './config/swagger';

// Import routes
import healthRoutes from './routes/health.routes';
import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes';
import organizationRoutes from './routes/organization.routes';
import workspaceRoutes from './routes/workspace.routes';
import serviceRoutes from './routes/service.routes';
import incidentRoutes from './routes/incident.routes';
import alertRoutes from './routes/alert.routes';
import deploymentRoutes from './routes/deployment.routes';
import infrastructureRoutes from './routes/infrastructure.routes';
import costRoutes from './routes/cost.routes';
import securityRoutes from './routes/security.routes';
import automationRoutes from './routes/automation.routes';
import integrationRoutes from './routes/integration.routes';
import aiRoutes from './routes/ai.routes';

const app: Application = express();

// Trust proxy (for rate limiting behind reverse proxy)
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());
app.use(hpp());

// CORS
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'X-Workspace-Id'],
  })
);

// Request parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Compression
app.use(compression());

// Request ID middleware
app.use(requestId);

// Logging
app.use(morganMiddleware);

// Rate limiting
app.use(rateLimiter);

// API Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Health check (no auth required)
app.use('/health', healthRoutes);

// API Routes
const apiRouter = express.Router();

apiRouter.use('/auth', authRoutes);
apiRouter.use('/users', userRoutes);
apiRouter.use('/organizations', organizationRoutes);
apiRouter.use('/workspaces', workspaceRoutes);
apiRouter.use('/services', serviceRoutes);
apiRouter.use('/incidents', incidentRoutes);
apiRouter.use('/alerts', alertRoutes);
apiRouter.use('/deployments', deploymentRoutes);
apiRouter.use('/infrastructure', infrastructureRoutes);
apiRouter.use('/cost', costRoutes);
apiRouter.use('/security', securityRoutes);
apiRouter.use('/automations', automationRoutes);
apiRouter.use('/integrations', integrationRoutes);
apiRouter.use('/ai', aiRoutes);

// Mount API routes
app.use(`/api/${env.API_VERSION}`, apiRouter);

// 404 handler
app.use(notFoundHandler);

// Error handler (must be last)
app.use(errorHandler);

export default app;
