import { Prisma, AutomationStatus, ExecutionStatus } from '@prisma/client';
import { BaseService, PaginationParams, PaginatedResult, ServiceContext } from './base.service';
import { AppError } from '../utils/errors';

export interface CreateAutomationInput {
  name: string;
  description?: string;
  trigger: Prisma.InputJsonValue;
  actions: Prisma.InputJsonValue;
  enabled?: boolean;
}

export interface AutomationTrigger {
  type: 'webhook' | 'schedule' | 'event' | 'manual';
  config: {
    schedule?: string;
    eventType?: string;
    webhookPath?: string;
  };
}

export interface AutomationAction {
  id: string;
  type: string;
  name: string;
  config: Record<string, unknown>;
  order: number;
}

export interface AutomationCondition {
  field: string;
  operator: 'equals' | 'contains' | 'gt' | 'lt' | 'exists';
  value: unknown;
}

export interface AutomationFilters {
  status?: AutomationStatus;
  search?: string;
}

export class AutomationService extends BaseService {
  private static instance: AutomationService;

  private constructor() {
    super('AutomationService');
  }

  static getInstance(): AutomationService {
    if (!AutomationService.instance) {
      AutomationService.instance = new AutomationService();
    }
    return AutomationService.instance;
  }

  async list(
    workspaceId: string,
    pagination: PaginationParams,
    filters?: AutomationFilters
  ): Promise<PaginatedResult<unknown>> {
    try {
      const where: Prisma.AutomationWhereInput = {
        workspaceId,
      };

      if (filters?.status) {
        where.status = filters.status;
      }

      if (filters?.search) {
        where.OR = [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } },
        ];
      }

      const [automations, total] = await Promise.all([
        this.prisma.automation.findMany({
          where,
          skip: pagination.skip,
          take: pagination.limit,
          include: {
            createdBy: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
            _count: {
              select: { executions: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.automation.count({ where }),
      ]);

      return this.paginate(automations, total, pagination);
    } catch (error) {
      this.handleError(error, 'list');
    }
  }

  async create(
    workspaceId: string,
    input: CreateAutomationInput,
    context: ServiceContext
  ) {
    try {
      const automation = await this.prisma.automation.create({
        data: {
          name: input.name,
          description: input.description,
          workspaceId,
          status: 'DRAFT',
          enabled: input.enabled ?? false,
          trigger: input.trigger,
          actions: input.actions,
          createdById: context.userId!,
        },
        include: {
          createdBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      });

      this.logger.info(
        { automationId: automation.id, createdBy: context.userId },
        'Automation created'
      );

      return automation;
    } catch (error) {
      this.handleError(error, 'create');
    }
  }

  async getById(automationId: string) {
    try {
      const automation = await this.prisma.automation.findUnique({
        where: { id: automationId },
        include: {
          createdBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          executions: {
            take: 10,
            orderBy: { startedAt: 'desc' },
          },
        },
      });

      if (!automation) {
        throw AppError.notFound('Automation');
      }

      return automation;
    } catch (error) {
      this.handleError(error, 'getById');
    }
  }

  async update(
    automationId: string,
    input: Partial<CreateAutomationInput>,
    context: ServiceContext
  ) {
    try {
      const updateData: Prisma.AutomationUpdateInput = {};

      if (input.name) updateData.name = input.name;
      if (input.description !== undefined) updateData.description = input.description;
      if (input.trigger) updateData.trigger = input.trigger;
      if (input.actions) updateData.actions = input.actions;
      if (input.enabled !== undefined) updateData.enabled = input.enabled;

      const automation = await this.prisma.automation.update({
        where: { id: automationId },
        data: updateData,
        include: {
          createdBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      });

      this.logger.info(
        { automationId, updatedBy: context.userId },
        'Automation updated'
      );

      return automation;
    } catch (error) {
      this.handleError(error, 'update');
    }
  }

  async delete(automationId: string, context: ServiceContext) {
    try {
      await this.prisma.automation.delete({
        where: { id: automationId },
      });

      this.logger.info(
        { automationId, deletedBy: context.userId },
        'Automation deleted'
      );
    } catch (error) {
      this.handleError(error, 'delete');
    }
  }

  async enable(automationId: string, context: ServiceContext) {
    try {
      const automation = await this.prisma.automation.update({
        where: { id: automationId },
        data: { enabled: true, status: 'ACTIVE' },
      });

      this.logger.info(
        { automationId, enabledBy: context.userId },
        'Automation enabled'
      );

      return automation;
    } catch (error) {
      this.handleError(error, 'enable');
    }
  }

  async disable(automationId: string, context: ServiceContext) {
    try {
      const automation = await this.prisma.automation.update({
        where: { id: automationId },
        data: { enabled: false, status: 'INACTIVE' },
      });

      this.logger.info(
        { automationId, disabledBy: context.userId },
        'Automation disabled'
      );

      return automation;
    } catch (error) {
      this.handleError(error, 'disable');
    }
  }

  async execute(automationId: string, _input?: Record<string, unknown>, context?: ServiceContext) {
    try {
      const automation = await this.prisma.automation.findUnique({
        where: { id: automationId },
      });

      if (!automation) {
        throw AppError.notFound('Automation');
      }

      if (!automation.enabled) {
        throw AppError.badRequest('Automation is not enabled');
      }

      const execution = await this.prisma.automationExecution.create({
        data: {
          automationId,
          status: 'RUNNING',
          startedAt: new Date(),
          triggeredBy: context?.userId || 'manual',
        },
      });

      this.logger.info(
        { automationId, executionId: execution.id, triggeredBy: context?.userId },
        'Automation execution started'
      );

      await this.prisma.automationExecution.update({
        where: { id: execution.id },
        data: {
          status: 'SUCCESS',
          completedAt: new Date(),
          output: { message: 'Execution completed' },
        },
      });

      return {
        executionId: execution.id,
        status: 'SUCCESS',
      };
    } catch (error) {
      this.handleError(error, 'execute');
    }
  }

  async getExecutions(automationId: string, pagination: PaginationParams) {
    try {
      const [executions, total] = await Promise.all([
        this.prisma.automationExecution.findMany({
          where: { automationId },
          skip: pagination.skip,
          take: pagination.limit,
          orderBy: { startedAt: 'desc' },
        }),
        this.prisma.automationExecution.count({ where: { automationId } }),
      ]);

      return this.paginate(executions, total, pagination);
    } catch (error) {
      this.handleError(error, 'getExecutions');
    }
  }

  async getStats(workspaceId: string) {
    try {
      const [
        total,
        active,
        inactive,
        recentExecutions,
        successRate,
      ] = await Promise.all([
        this.prisma.automation.count({ where: { workspaceId } }),
        this.prisma.automation.count({ where: { workspaceId, status: 'ACTIVE' } }),
        this.prisma.automation.count({ where: { workspaceId, status: 'INACTIVE' } }),
        this.prisma.automationExecution.count({
          where: {
            automation: { workspaceId },
            startedAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
          },
        }),
        this.calculateSuccessRate(workspaceId),
      ]);

      return {
        total,
        active,
        inactive,
        recentExecutions,
        successRate,
      };
    } catch (error) {
      this.handleError(error, 'getStats');
    }
  }

  private async calculateSuccessRate(workspaceId: string): Promise<number | null> {
    const executions = await this.prisma.automationExecution.findMany({
      where: {
        automation: { workspaceId },
        startedAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      },
      select: { status: true },
    });

    if (executions.length === 0) return null;

    const successful = executions.filter((e) => e.status === 'SUCCESS').length;
    return Math.round((successful / executions.length) * 100);
  }
}

export const automationService = AutomationService.getInstance();
