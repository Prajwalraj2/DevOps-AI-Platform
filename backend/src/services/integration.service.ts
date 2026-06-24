import { Prisma, IntegrationStatus } from '@prisma/client';
import crypto from 'crypto';
import { BaseService, PaginationParams, PaginatedResult, ServiceContext } from './base.service';
import { AppError } from '../utils/errors';
import { env } from '../config/env';

export interface CreateIntegrationInput {
  name: string;
  type: string;
  config?: Prisma.InputJsonValue;
  credentials?: Prisma.InputJsonValue;
}

export interface UpdateIntegrationInput {
  name?: string;
  config?: Prisma.InputJsonValue;
  credentials?: Prisma.InputJsonValue;
}

export interface IntegrationFilters {
  type?: string;
  status?: IntegrationStatus;
}

export class IntegrationService extends BaseService {
  private static instance: IntegrationService;
  private readonly encryptionKey: Buffer;

  private constructor() {
    super('IntegrationService');
    // Use JWT_SECRET for encryption if ENCRYPTION_KEY is not set
    const key = process.env.ENCRYPTION_KEY || env.JWT_SECRET;
    this.encryptionKey = crypto.scryptSync(key, 'salt', 32);
  }

  static getInstance(): IntegrationService {
    if (!IntegrationService.instance) {
      IntegrationService.instance = new IntegrationService();
    }
    return IntegrationService.instance;
  }

  async list(
    workspaceId: string,
    pagination: PaginationParams,
    filters?: IntegrationFilters
  ): Promise<PaginatedResult<unknown>> {
    try {
      const where: Prisma.IntegrationWhereInput = {
        workspaceId,
      };

      if (filters?.type) {
        where.type = filters.type;
      }

      if (filters?.status) {
        where.status = filters.status;
      }

      const [integrations, total] = await Promise.all([
        this.prisma.integration.findMany({
          where,
          skip: pagination.skip,
          take: pagination.limit,
          select: {
            id: true,
            name: true,
            type: true,
            status: true,
            lastSyncAt: true,
            config: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.integration.count({ where }),
      ]);

      return this.paginate(integrations, total, pagination);
    } catch (error) {
      this.handleError(error, 'list');
    }
  }

  async create(
    workspaceId: string,
    input: CreateIntegrationInput,
    context: ServiceContext
  ) {
    try {
      const integration = await this.prisma.integration.create({
        data: {
          name: input.name,
          type: input.type,
          workspaceId,
          organizationId: context.organizationId,
          status: 'PENDING',
          config: input.config,
          credentials: input.credentials,
        },
        select: {
          id: true,
          name: true,
          type: true,
          status: true,
          config: true,
          createdAt: true,
        },
      });

      this.logger.info(
        { integrationId: integration.id, type: integration.type },
        'Integration created'
      );

      await this.testConnection(integration.id, context);

      return integration;
    } catch (error) {
      this.handleError(error, 'create');
    }
  }

  async getById(integrationId: string, includeConfig: boolean = false) {
    try {
      const integration = await this.prisma.integration.findUnique({
        where: { id: integrationId },
        select: {
          id: true,
          name: true,
          type: true,
          status: true,
          lastSyncAt: true,
          config: includeConfig,
          createdAt: true,
          updatedAt: true,
          workspace: {
            select: { id: true, name: true },
          },
        },
      });

      if (!integration) {
        throw AppError.notFound('Integration');
      }

      return integration;
    } catch (error) {
      this.handleError(error, 'getById');
    }
  }

  async update(
    integrationId: string,
    input: UpdateIntegrationInput,
    context: ServiceContext
  ) {
    try {
      const updateData: Prisma.IntegrationUpdateInput = {};

      if (input.name) {
        updateData.name = input.name;
      }

      if (input.config) {
        updateData.config = input.config;
      }

      if (input.credentials) {
        updateData.credentials = input.credentials;
        updateData.status = 'PENDING';
      }

      const integration = await this.prisma.integration.update({
        where: { id: integrationId },
        data: updateData,
        select: {
          id: true,
          name: true,
          type: true,
          status: true,
          config: true,
        },
      });

      this.logger.info(
        { integrationId, updatedBy: context.userId },
        'Integration updated'
      );

      if (input.credentials) {
        await this.testConnection(integrationId, context);
      }

      return integration;
    } catch (error) {
      this.handleError(error, 'update');
    }
  }

  async delete(integrationId: string, context: ServiceContext) {
    try {
      await this.prisma.integration.delete({
        where: { id: integrationId },
      });

      this.logger.info(
        { integrationId, deletedBy: context.userId },
        'Integration deleted'
      );
    } catch (error) {
      this.handleError(error, 'delete');
    }
  }

  async testConnection(integrationId: string, _context?: ServiceContext) {
    try {
      const integration = await this.prisma.integration.findUnique({
        where: { id: integrationId },
        select: {
          id: true,
          type: true,
          config: true,
          credentials: true,
        },
      });

      if (!integration) {
        throw AppError.notFound('Integration');
      }

      this.logger.info({ integrationId, type: integration.type }, 'Testing integration connection');

      // TODO: Implement actual connection testing based on type
      const testResult = { success: true };

      await this.prisma.integration.update({
        where: { id: integrationId },
        data: {
          status: testResult.success ? 'ACTIVE' : 'ERROR',
          lastSyncAt: testResult.success ? new Date() : undefined,
        },
      });

      return testResult;
    } catch (error) {
      this.handleError(error, 'testConnection');
    }
  }

  async sync(integrationId: string, context: ServiceContext) {
    try {
      const integration = await this.prisma.integration.findUnique({
        where: { id: integrationId },
      });

      if (!integration) {
        throw AppError.notFound('Integration');
      }

      if (integration.status !== 'ACTIVE') {
        throw AppError.badRequest('Integration is not active');
      }

      this.logger.info({ integrationId, triggeredBy: context.userId }, 'Syncing integration');

      await this.prisma.integration.update({
        where: { id: integrationId },
        data: { lastSyncAt: new Date() },
      });

      return {
        success: true,
        syncedAt: new Date(),
      };
    } catch (error) {
      this.handleError(error, 'sync');
    }
  }

  async getWebhookUrl(integrationId: string): Promise<string> {
    try {
      const integration = await this.prisma.integration.findUnique({
        where: { id: integrationId },
        select: { id: true, workspaceId: true },
      });

      if (!integration) {
        throw AppError.notFound('Integration');
      }

      const webhookToken = this.generateWebhookToken(integrationId);
      const appUrl = process.env.APP_URL || `http://localhost:${env.PORT}`;
      return `${appUrl}/api/v1/webhooks/${integration.workspaceId}/${integrationId}/${webhookToken}`;
    } catch (error) {
      this.handleError(error, 'getWebhookUrl');
    }
  }

  async handleWebhook(
    integrationId: string,
    _payload: Record<string, unknown>,
    _headers: Record<string, string>
  ) {
    try {
      const integration = await this.prisma.integration.findUnique({
        where: { id: integrationId },
        select: {
          id: true,
          type: true,
          config: true,
        },
      });

      if (!integration) {
        throw AppError.notFound('Integration');
      }

      this.logger.info({ integrationId, type: integration.type }, 'Webhook received');

      return {
        success: true,
        processed: true,
      };
    } catch (error) {
      this.handleError(error, 'handleWebhook');
    }
  }

  async getStats(workspaceId: string) {
    try {
      const [total, active, error, byType] = await Promise.all([
        this.prisma.integration.count({ where: { workspaceId } }),
        this.prisma.integration.count({ where: { workspaceId, status: 'ACTIVE' } }),
        this.prisma.integration.count({ where: { workspaceId, status: 'ERROR' } }),
        this.prisma.integration.groupBy({
          by: ['type'],
          where: { workspaceId },
          _count: true,
        }),
      ]);

      return {
        total,
        active,
        error,
        byType: byType.map((t) => ({ type: t.type, count: t._count })),
      };
    } catch (error) {
      this.handleError(error, 'getStats');
    }
  }

  private generateWebhookToken(integrationId: string): string {
    return crypto
      .createHmac('sha256', env.JWT_SECRET)
      .update(integrationId)
      .digest('hex')
      .substring(0, 32);
  }
}

export const integrationService = IntegrationService.getInstance();
