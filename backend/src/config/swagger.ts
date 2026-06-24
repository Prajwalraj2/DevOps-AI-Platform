import swaggerJsdoc from 'swagger-jsdoc';
import { env } from './env';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'DevOps AI Platform API',
      version: '1.0.0',
      description: `
        DevOps AI Platform API Documentation
        
        This API provides endpoints for managing DevOps operations, 
        infrastructure, incidents, deployments, and AI-powered automation.
      `,
      contact: {
        name: 'DevOps AI Platform Team',
        email: 'support@devops-ai-platform.com',
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
    },
    servers: [
      {
        url: `http://localhost:${env.PORT}/api/${env.API_VERSION}`,
        description: 'Development server',
      },
      {
        url: `https://api.devops-ai-platform.com/api/${env.API_VERSION}`,
        description: 'Production server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter your JWT token',
        },
        apiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
          description: 'API key for service-to-service communication',
        },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'VALIDATION_ERROR' },
                message: { type: 'string', example: 'Invalid input data' },
                details: { type: 'object' },
              },
            },
            requestId: { type: 'string', example: '550e8400-e29b-41d4-a716-446655440000' },
          },
        },
        Pagination: {
          type: 'object',
          properties: {
            page: { type: 'integer', example: 1 },
            limit: { type: 'integer', example: 20 },
            total: { type: 'integer', example: 100 },
            totalPages: { type: 'integer', example: 5 },
          },
        },
        SuccessResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: { type: 'object' },
            meta: { $ref: '#/components/schemas/Pagination' },
            requestId: { type: 'string' },
          },
        },
      },
      parameters: {
        PageParam: {
          name: 'page',
          in: 'query',
          schema: { type: 'integer', minimum: 1, default: 1 },
          description: 'Page number',
        },
        LimitParam: {
          name: 'limit',
          in: 'query',
          schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          description: 'Number of items per page',
        },
        WorkspaceIdHeader: {
          name: 'X-Workspace-Id',
          in: 'header',
          required: true,
          schema: { type: 'string', format: 'uuid' },
          description: 'Workspace ID for multi-tenant operations',
        },
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: 'Auth', description: 'Authentication endpoints' },
      { name: 'Users', description: 'User management' },
      { name: 'Organizations', description: 'Organization management' },
      { name: 'Workspaces', description: 'Workspace management' },
      { name: 'Services', description: 'Service catalog and management' },
      { name: 'Incidents', description: 'Incident management' },
      { name: 'Alerts', description: 'Alert management' },
      { name: 'Deployments', description: 'Deployment management' },
      { name: 'Infrastructure', description: 'Infrastructure management' },
      { name: 'Cost', description: 'Cost management and optimization' },
      { name: 'Security', description: 'Security scanning and compliance' },
      { name: 'Automations', description: 'Automation workflows' },
      { name: 'Integrations', description: 'Third-party integrations' },
      { name: 'AI', description: 'AI-powered features' },
    ],
  },
  apis: ['./src/routes/*.ts', './src/controllers/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);
