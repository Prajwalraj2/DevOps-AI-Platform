import { Prisma, DeploymentStatus, Environment } from '@prisma/client';
import { BaseService, PaginationParams, PaginatedResult, ServiceContext } from './base.service';
import { AppError } from '../utils/errors';

export interface CreateDeploymentInput {
  serviceId: string;
  environment: Environment;
  version: string;
  commitSha?: string;
  commitMessage?: string;
  metadata?: Prisma.InputJsonValue;
}

export interface DeploymentFilters {
  status?: DeploymentStatus;
  environment?: Environment;
  serviceId?: string;
}

export class DeploymentService extends BaseService {
  private static instance: DeploymentService;

  private constructor() {
    super('DeploymentService');
  }

  static getInstance(): DeploymentService {
    if (!DeploymentService.instance) {
      DeploymentService.instance = new DeploymentService();
    }
    return DeploymentService.instance;
  }

  async list(
    workspaceId: string,
    pagination: PaginationParams,
    filters?: DeploymentFilters
  ): Promise<PaginatedResult<unknown>> {
    try {
      const where: Prisma.DeploymentWhereInput = {
        workspaceId,
      };

      if (filters?.status) {
        where.status = filters.status;
      }

      if (filters?.environment) {
        where.environment = filters.environment;
      }

      if (filters?.serviceId) {
        where.serviceId = filters.serviceId;
      }

      const [deployments, total] = await Promise.all([
        this.prisma.deployment.findMany({
          where,
          skip: pagination.skip,
          take: pagination.limit,
          include: {
            service: {
              select: { id: true, name: true },
            },
            deployedBy: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.deployment.count({ where }),
      ]);

      return this.paginate(deployments, total, pagination);
    } catch (error) {
      this.handleError(error, 'list');
    }
  }

  async create(
    workspaceId: string,
    input: CreateDeploymentInput,
    context: ServiceContext
  ) {
    try {
      const service = await this.prisma.service.findUnique({
        where: { id: input.serviceId },
        select: { id: true, name: true, workspaceId: true },
      });

      if (!service || service.workspaceId !== workspaceId) {
        throw AppError.notFound('Service');
      }

      const deployment = await this.prisma.deployment.create({
        data: {
          ...input,
          workspaceId,
          status: 'PENDING',
          deployedById: context.userId!,
        },
        include: {
          service: {
            select: { id: true, name: true },
          },
          deployedBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      });

      this.logger.info(
        { 
          deploymentId: deployment.id, 
          serviceId: input.serviceId,
          environment: input.environment,
          deployedBy: context.userId 
        },
        'Deployment created'
      );

      return deployment;
    } catch (error) {
      this.handleError(error, 'create');
    }
  }

  async getById(deploymentId: string) {
    try {
      const deployment = await this.prisma.deployment.findUnique({
        where: { id: deploymentId },
        include: {
          service: {
            select: { id: true, name: true, tier: true },
          },
          deployedBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              avatar: true,
            },
          },
          workspace: {
            select: { id: true, name: true },
          },
        },
      });

      if (!deployment) {
        throw AppError.notFound('Deployment');
      }

      return deployment;
    } catch (error) {
      this.handleError(error, 'getById');
    }
  }

  async updateStatus(
    deploymentId: string,
    status: DeploymentStatus,
    metadata?: { logs?: string }
  ) {
    try {
      const updateData: Prisma.DeploymentUpdateInput = { status };

      if (status === 'SUCCESS' || status === 'FAILED' || status === 'CANCELLED') {
        updateData.completedAt = new Date();
      }

      if (metadata?.logs) {
        updateData.logs = metadata.logs;
      }

      const deployment = await this.prisma.deployment.update({
        where: { id: deploymentId },
        data: updateData,
        include: {
          service: {
            select: { id: true, name: true },
          },
        },
      });

      this.logger.info(
        { deploymentId, status },
        'Deployment status updated'
      );

      return deployment;
    } catch (error) {
      this.handleError(error, 'updateStatus');
    }
  }

  async cancel(deploymentId: string, _context: ServiceContext) {
    try {
      const deployment = await this.prisma.deployment.findUnique({
        where: { id: deploymentId },
        select: { status: true },
      });

      if (!deployment) {
        throw AppError.notFound('Deployment');
      }

      if (!['PENDING', 'IN_PROGRESS'].includes(deployment.status)) {
        throw AppError.badRequest('Can only cancel pending or in-progress deployments');
      }

      return this.updateStatus(deploymentId, 'CANCELLED');
    } catch (error) {
      this.handleError(error, 'cancel');
    }
  }

  async rollback(
    deploymentId: string,
    targetDeploymentId: string,
    context: ServiceContext
  ) {
    try {
      const [currentDeployment, targetDeployment] = await Promise.all([
        this.prisma.deployment.findUnique({
          where: { id: deploymentId },
          include: { service: true },
        }),
        this.prisma.deployment.findUnique({
          where: { id: targetDeploymentId },
        }),
      ]);

      if (!currentDeployment || !targetDeployment) {
        throw AppError.notFound('Deployment');
      }

      if (targetDeployment.status !== 'SUCCESS') {
        throw AppError.badRequest('Can only rollback to a successful deployment');
      }

      const rollbackDeployment = await this.prisma.deployment.create({
        data: {
          serviceId: currentDeployment.serviceId,
          workspaceId: currentDeployment.workspaceId,
          environment: currentDeployment.environment,
          version: targetDeployment.version,
          commitSha: targetDeployment.commitSha,
          status: 'PENDING',
          triggeredBy: 'ROLLBACK',
          deployedById: context.userId!,
          metadata: {
            isRollback: true,
            rollbackFromDeploymentId: deploymentId,
            rollbackToDeploymentId: targetDeploymentId,
          },
        },
        include: {
          service: {
            select: { id: true, name: true },
          },
        },
      });

      this.logger.info(
        { 
          rollbackDeploymentId: rollbackDeployment.id,
          fromDeploymentId: deploymentId,
          toDeploymentId: targetDeploymentId,
          deployedBy: context.userId 
        },
        'Rollback deployment created'
      );

      return rollbackDeployment;
    } catch (error) {
      this.handleError(error, 'rollback');
    }
  }

  async getHistory(serviceId: string, limit: number = 10) {
    try {
      const deployments = await this.prisma.deployment.findMany({
        where: { serviceId },
        take: limit,
        include: {
          deployedBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      return deployments;
    } catch (error) {
      this.handleError(error, 'getHistory');
    }
  }

  async getStats(workspaceId: string, timeRangeHours: number = 24) {
    try {
      const since = new Date(Date.now() - timeRangeHours * 60 * 60 * 1000);

      const [
        total,
        success,
        failed,
        inProgress,
      ] = await Promise.all([
        this.prisma.deployment.count({
          where: { workspaceId, createdAt: { gte: since } },
        }),
        this.prisma.deployment.count({
          where: { workspaceId, status: 'SUCCESS', createdAt: { gte: since } },
        }),
        this.prisma.deployment.count({
          where: { workspaceId, status: 'FAILED', createdAt: { gte: since } },
        }),
        this.prisma.deployment.count({
          where: { workspaceId, status: 'IN_PROGRESS' },
        }),
      ]);

      const byEnvironment = await this.prisma.deployment.groupBy({
        by: ['environment'],
        where: { workspaceId, createdAt: { gte: since } },
        _count: true,
      });

      return {
        timeRangeHours,
        total,
        success,
        failed,
        inProgress,
        successRate: total > 0 ? ((success / total) * 100).toFixed(1) : 0,
        byEnvironment: byEnvironment.map((e) => ({
          environment: e.environment,
          count: e._count,
        })),
      };
    } catch (error) {
      this.handleError(error, 'getStats');
    }
  }
}

export const deploymentService = DeploymentService.getInstance();
