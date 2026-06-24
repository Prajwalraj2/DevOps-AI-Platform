import { Prisma, ServiceStatus, ServiceTier, ServiceType } from '@prisma/client';
import { BaseService, PaginationParams, PaginatedResult, ServiceContext } from './base.service';
import { AppError } from '../utils/errors';

export interface CreateServiceInput {
  name: string;
  description?: string;
  type?: ServiceType;
  tier?: ServiceTier;
  repository?: string;
  language?: string;
  framework?: string;
  owner?: string;
  metadata?: Prisma.InputJsonValue;
}

export interface UpdateServiceInput {
  name?: string;
  description?: string;
  type?: ServiceType;
  tier?: ServiceTier;
  status?: ServiceStatus;
  repository?: string;
  language?: string;
  framework?: string;
  owner?: string;
  metadata?: Prisma.InputJsonValue;
}

export interface ServiceFilters {
  status?: ServiceStatus;
  tier?: ServiceTier;
  type?: ServiceType;
  search?: string;
}

export class ServiceCatalogService extends BaseService {
  private static instance: ServiceCatalogService;

  private constructor() {
    super('ServiceCatalogService');
  }

  static getInstance(): ServiceCatalogService {
    if (!ServiceCatalogService.instance) {
      ServiceCatalogService.instance = new ServiceCatalogService();
    }
    return ServiceCatalogService.instance;
  }

  async list(
    workspaceId: string,
    pagination: PaginationParams,
    filters?: ServiceFilters
  ): Promise<PaginatedResult<unknown>> {
    try {
      const where: Prisma.ServiceWhereInput = {
        workspaceId,
      };

      if (filters?.status) {
        where.status = filters.status;
      }

      if (filters?.tier) {
        where.tier = filters.tier;
      }

      if (filters?.type) {
        where.type = filters.type;
      }

      if (filters?.search) {
        where.OR = [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } },
        ];
      }

      const [services, total] = await Promise.all([
        this.prisma.service.findMany({
          where,
          skip: pagination.skip,
          take: pagination.limit,
          include: {
            _count: {
              select: {
                incidents: true,
                alerts: true,
                deployments: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.service.count({ where }),
      ]);

      return this.paginate(services, total, pagination);
    } catch (error) {
      this.handleError(error, 'list');
    }
  }

  async create(
    workspaceId: string,
    input: CreateServiceInput,
    context: ServiceContext
  ) {
    try {
      const service = await this.prisma.service.create({
        data: {
          ...input,
          workspaceId,
          status: 'UNKNOWN',
        },
      });

      this.logger.info(
        { serviceId: service.id, workspaceId, createdBy: context.userId },
        'Service created'
      );

      return service;
    } catch (error) {
      this.handleError(error, 'create');
    }
  }

  async getById(serviceId: string, _context?: ServiceContext) {
    try {
      const service = await this.prisma.service.findUnique({
        where: { id: serviceId },
        include: {
          workspace: {
            select: {
              id: true,
              name: true,
            },
          },
          _count: {
            select: {
              incidents: true,
              alerts: true,
              deployments: true,
            },
          },
        },
      });

      if (!service) {
        throw AppError.notFound('Service');
      }

      return service;
    } catch (error) {
      this.handleError(error, 'getById');
    }
  }

  async update(
    serviceId: string,
    input: UpdateServiceInput,
    context: ServiceContext
  ) {
    try {
      const service = await this.prisma.service.update({
        where: { id: serviceId },
        data: input,
      });

      this.logger.info(
        { serviceId, updatedBy: context.userId },
        'Service updated'
      );

      return service;
    } catch (error) {
      this.handleError(error, 'update');
    }
  }

  async delete(serviceId: string, context: ServiceContext) {
    try {
      await this.prisma.service.delete({
        where: { id: serviceId },
      });

      this.logger.info(
        { serviceId, deletedBy: context.userId },
        'Service deleted'
      );
    } catch (error) {
      this.handleError(error, 'delete');
    }
  }

  async getHealth(serviceId: string) {
    try {
      const service = await this.prisma.service.findUnique({
        where: { id: serviceId },
        include: {
          _count: {
            select: {
              alerts: { where: { status: { in: ['FIRING', 'ACKNOWLEDGED'] } } },
              incidents: { where: { status: { in: ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS'] } } },
            },
          },
        },
      });

      if (!service) {
        throw AppError.notFound('Service');
      }

      const alertWeight = 10;
      const incidentWeight = 25;
      const deduction = 
        (service._count.alerts * alertWeight) + 
        (service._count.incidents * incidentWeight);
      
      const healthScore = Math.max(0, 100 - deduction);

      return {
        serviceId: service.id,
        name: service.name,
        status: service.status,
        healthScore,
        activeAlerts: service._count.alerts,
        activeIncidents: service._count.incidents,
      };
    } catch (error) {
      this.handleError(error, 'getHealth');
    }
  }

  async getMetrics(serviceId: string, timeRange: string = '24h') {
    try {
      const service = await this.prisma.service.findUnique({
        where: { id: serviceId },
      });

      if (!service) {
        throw AppError.notFound('Service');
      }

      const now = new Date();
      const rangeMs = this.parseTimeRange(timeRange);
      const since = new Date(now.getTime() - rangeMs);

      const [deployments, incidents, alerts] = await Promise.all([
        this.prisma.deployment.count({
          where: { serviceId, createdAt: { gte: since } },
        }),
        this.prisma.incident.count({
          where: { serviceId, createdAt: { gte: since } },
        }),
        this.prisma.alert.count({
          where: { serviceId, createdAt: { gte: since } },
        }),
      ]);

      return {
        timeRange,
        deployments,
        incidents,
        alerts,
        requestRate: null,
        errorRate: null,
        p50Latency: null,
        p99Latency: null,
      };
    } catch (error) {
      this.handleError(error, 'getMetrics');
    }
  }

  async getDependencies(serviceId: string) {
    try {
      const service = await this.prisma.service.findUnique({
        where: { id: serviceId },
        include: {
          dependencies: {
            include: {
              dependency: {
                select: { id: true, name: true, status: true },
              },
            },
          },
          dependents: {
            include: {
              service: {
                select: { id: true, name: true, status: true },
              },
            },
          },
        },
      });

      if (!service) {
        throw AppError.notFound('Service');
      }

      return {
        serviceId: service.id,
        name: service.name,
        upstreamServices: service.dependencies.map((d) => d.dependency),
        downstreamServices: service.dependents.map((d) => d.service),
      };
    } catch (error) {
      this.handleError(error, 'getDependencies');
    }
  }

  private parseTimeRange(range: string): number {
    const DEFAULT_MS = 24 * 60 * 60 * 1000;
    const match = /^(\d+)([hd])$/.exec(range);
    
    if (!match) return DEFAULT_MS;

    const valueStr = match[1] as string;
    const unit = match[2] as string;

    const value = parseInt(valueStr, 10);
    if (isNaN(value)) return DEFAULT_MS;

    switch (unit) {
      case 'h': return value * 60 * 60 * 1000;
      case 'd': return value * 24 * 60 * 60 * 1000;
      default: return DEFAULT_MS;
    }
  }
}

export const serviceCatalogService = ServiceCatalogService.getInstance();
