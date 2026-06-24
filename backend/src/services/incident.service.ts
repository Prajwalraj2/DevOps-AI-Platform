import { Prisma, IncidentStatus, Severity } from '@prisma/client';
import { BaseService, PaginationParams, PaginatedResult, ServiceContext } from './base.service';
import { AppError } from '../utils/errors';

export interface CreateIncidentInput {
  title: string;
  description?: string;
  severity: Severity;
  serviceId?: string;
  assigneeId?: string;
}

export interface UpdateIncidentInput {
  title?: string;
  description?: string;
  severity?: Severity;
  status?: IncidentStatus;
  serviceId?: string;
  assigneeId?: string;
  resolution?: string;
  rootCause?: string;
}

export interface IncidentFilters {
  status?: IncidentStatus;
  severity?: Severity;
  serviceId?: string;
  assigneeId?: string;
}

export class IncidentService extends BaseService {
  private static instance: IncidentService;

  private constructor() {
    super('IncidentService');
  }

  static getInstance(): IncidentService {
    if (!IncidentService.instance) {
      IncidentService.instance = new IncidentService();
    }
    return IncidentService.instance;
  }

  async list(
    workspaceId: string,
    pagination: PaginationParams,
    filters?: IncidentFilters
  ): Promise<PaginatedResult<unknown>> {
    try {
      const where: Prisma.IncidentWhereInput = {
        workspaceId,
      };

      if (filters?.status) {
        where.status = filters.status;
      }

      if (filters?.severity) {
        where.severity = filters.severity;
      }

      if (filters?.serviceId) {
        where.serviceId = filters.serviceId;
      }

      if (filters?.assigneeId) {
        where.assigneeId = filters.assigneeId;
      }

      const [incidents, total] = await Promise.all([
        this.prisma.incident.findMany({
          where,
          skip: pagination.skip,
          take: pagination.limit,
          include: {
            service: {
              select: { id: true, name: true },
            },
            assignee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            createdBy: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
          orderBy: [
            { severity: 'asc' },
            { createdAt: 'desc' },
          ],
        }),
        this.prisma.incident.count({ where }),
      ]);

      return this.paginate(incidents, total, pagination);
    } catch (error) {
      this.handleError(error, 'list');
    }
  }

  async create(
    workspaceId: string,
    input: CreateIncidentInput,
    context: ServiceContext
  ) {
    try {
      const lastIncident = await this.prisma.incident.findFirst({
        where: { workspaceId },
        orderBy: { number: 'desc' },
        select: { number: true },
      });

      const nextNumber = (lastIncident?.number ?? 0) + 1;

      const incident = await this.executeInTransaction(async (tx) => {
        const newIncident = await tx.incident.create({
          data: {
            title: input.title,
            description: input.description,
            severity: input.severity,
            serviceId: input.serviceId,
            assigneeId: input.assigneeId,
            workspaceId,
            status: 'OPEN',
            number: nextNumber,
            createdById: context.userId!,
          },
          include: {
            service: {
              select: { id: true, name: true },
            },
            assignee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        });

        await tx.incidentTimeline.create({
          data: {
            incidentId: newIncident.id,
            type: 'CREATED',
            content: 'Incident created',
            userId: context.userId,
          },
        });

        return newIncident;
      });

      this.logger.info(
        { incidentId: incident.id, severity: incident.severity, createdBy: context.userId },
        'Incident created'
      );

      return incident;
    } catch (error) {
      this.handleError(error, 'create');
    }
  }

  async getById(incidentId: string) {
    try {
      const incident = await this.prisma.incident.findUnique({
        where: { id: incidentId },
        include: {
          service: {
            select: { id: true, name: true },
          },
          assignee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              avatar: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          acknowledgedBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          resolvedBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          workspace: {
            select: { id: true, name: true },
          },
          timeline: {
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!incident) {
        throw AppError.notFound('Incident');
      }

      return incident;
    } catch (error) {
      this.handleError(error, 'getById');
    }
  }

  async update(
    incidentId: string,
    input: UpdateIncidentInput,
    context: ServiceContext
  ) {
    try {
      const currentIncident = await this.prisma.incident.findUnique({
        where: { id: incidentId },
        select: { status: true },
      });

      if (!currentIncident) {
        throw AppError.notFound('Incident');
      }

      const incident = await this.executeInTransaction(async (tx) => {
        const updated = await tx.incident.update({
          where: { id: incidentId },
          data: input,
          include: {
            service: {
              select: { id: true, name: true },
            },
            assignee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        });

        if (input.status && input.status !== currentIncident.status) {
          await tx.incidentTimeline.create({
            data: {
              incidentId,
              type: 'STATUS_CHANGE',
              content: `Status changed from ${currentIncident.status} to ${input.status}`,
              userId: context.userId,
            },
          });
        }

        if (input.assigneeId) {
          await tx.incidentTimeline.create({
            data: {
              incidentId,
              type: 'ASSIGNED',
              content: 'Incident assigned',
              userId: context.userId,
              metadata: { assigneeId: input.assigneeId },
            },
          });
        }

        return updated;
      });

      this.logger.info(
        { incidentId, updatedBy: context.userId },
        'Incident updated'
      );

      return incident;
    } catch (error) {
      this.handleError(error, 'update');
    }
  }

  async acknowledge(incidentId: string, context: ServiceContext) {
    try {
      const incident = await this.executeInTransaction(async (tx) => {
        const updated = await tx.incident.update({
          where: { id: incidentId },
          data: {
            status: 'ACKNOWLEDGED',
            acknowledgedById: context.userId,
            acknowledgedAt: new Date(),
          },
          include: {
            service: { select: { id: true, name: true } },
          },
        });

        await tx.incidentTimeline.create({
          data: {
            incidentId,
            type: 'ACKNOWLEDGED',
            content: 'Incident acknowledged',
            userId: context.userId,
          },
        });

        return updated;
      });

      this.logger.info(
        { incidentId, acknowledgedBy: context.userId },
        'Incident acknowledged'
      );

      return incident;
    } catch (error) {
      this.handleError(error, 'acknowledge');
    }
  }

  async resolve(
    incidentId: string,
    resolution: string,
    context: ServiceContext
  ) {
    try {
      const incident = await this.executeInTransaction(async (tx) => {
        const updated = await tx.incident.update({
          where: { id: incidentId },
          data: {
            status: 'RESOLVED',
            resolvedById: context.userId,
            resolvedAt: new Date(),
            resolution,
          },
          include: {
            service: { select: { id: true, name: true } },
          },
        });

        await tx.incidentTimeline.create({
          data: {
            incidentId,
            type: 'RESOLVED',
            content: resolution,
            userId: context.userId,
          },
        });

        return updated;
      });

      this.logger.info(
        { incidentId, resolvedBy: context.userId },
        'Incident resolved'
      );

      return incident;
    } catch (error) {
      this.handleError(error, 'resolve');
    }
  }

  async addComment(
    incidentId: string,
    comment: string,
    context: ServiceContext
  ) {
    try {
      await this.prisma.incidentTimeline.create({
        data: {
          incidentId,
          type: 'COMMENT',
          content: comment,
          userId: context.userId,
        },
      });

      this.logger.info(
        { incidentId, userId: context.userId },
        'Comment added to incident'
      );

      return { success: true };
    } catch (error) {
      this.handleError(error, 'addComment');
    }
  }

  async getStats(workspaceId: string) {
    try {
      const [
        total,
        open,
        acknowledged,
        inProgress,
        resolved,
        critical,
        high,
        mttr,
      ] = await Promise.all([
        this.prisma.incident.count({ where: { workspaceId } }),
        this.prisma.incident.count({ where: { workspaceId, status: 'OPEN' } }),
        this.prisma.incident.count({ where: { workspaceId, status: 'ACKNOWLEDGED' } }),
        this.prisma.incident.count({ where: { workspaceId, status: 'IN_PROGRESS' } }),
        this.prisma.incident.count({ where: { workspaceId, status: 'RESOLVED' } }),
        this.prisma.incident.count({ where: { workspaceId, severity: 'CRITICAL' } }),
        this.prisma.incident.count({ where: { workspaceId, severity: 'HIGH' } }),
        this.calculateMTTR(workspaceId),
      ]);

      return {
        total,
        byStatus: { open, acknowledged, inProgress, resolved },
        bySeverity: { critical, high },
        mttr,
      };
    } catch (error) {
      this.handleError(error, 'getStats');
    }
  }

  private async calculateMTTR(workspaceId: string): Promise<number | null> {
    const resolvedIncidents = await this.prisma.incident.findMany({
      where: {
        workspaceId,
        status: 'RESOLVED',
        resolvedAt: { not: null },
      },
      select: {
        createdAt: true,
        resolvedAt: true,
      },
      orderBy: { resolvedAt: 'desc' },
      take: 50,
    });

    if (resolvedIncidents.length === 0) return null;

    const totalMinutes = resolvedIncidents.reduce((sum, incident) => {
      const duration = (incident.resolvedAt!.getTime() - incident.createdAt.getTime()) / 1000 / 60;
      return sum + duration;
    }, 0);

    return Math.round(totalMinutes / resolvedIncidents.length);
  }
}

export const incidentService = IncidentService.getInstance();

export type IncidentTimelineEntry = {
  type: string;
  content: string;
  userId?: string;
  timestamp?: Date;
  metadata?: Record<string, unknown>;
};
