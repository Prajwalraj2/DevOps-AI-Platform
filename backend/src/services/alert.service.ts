import { Prisma, AlertStatus, Severity } from '@prisma/client';
import { BaseService, PaginationParams, PaginatedResult, ServiceContext } from './base.service';
import { AppError } from '../utils/errors';

export interface CreateAlertInput {
  name: string;
  message?: string;
  severity: Severity;
  serviceId?: string;
  ruleId?: string;
}

export interface UpdateAlertInput {
  status?: AlertStatus;
  acknowledgedById?: string;
}

export interface AlertFilters {
  status?: AlertStatus;
  severity?: Severity;
  serviceId?: string;
}

export class AlertService extends BaseService {
  private static instance: AlertService;

  private constructor() {
    super('AlertService');
  }

  static getInstance(): AlertService {
    if (!AlertService.instance) {
      AlertService.instance = new AlertService();
    }
    return AlertService.instance;
  }

  async list(
    workspaceId: string,
    pagination: PaginationParams,
    filters?: AlertFilters
  ): Promise<PaginatedResult<unknown>> {
    try {
      const where: Prisma.AlertWhereInput = {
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

      const [alerts, total] = await Promise.all([
        this.prisma.alert.findMany({
          where,
          skip: pagination.skip,
          take: pagination.limit,
          include: {
            service: {
              select: { id: true, name: true },
            },
            acknowledgedBy: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
          orderBy: [
            { severity: 'asc' },
            { firedAt: 'desc' },
          ],
        }),
        this.prisma.alert.count({ where }),
      ]);

      return this.paginate(alerts, total, pagination);
    } catch (error) {
      this.handleError(error, 'list');
    }
  }

  async create(workspaceId: string, input: CreateAlertInput) {
    try {
      const existingAlert = await this.prisma.alert.findFirst({
        where: {
          workspaceId,
          name: input.name,
          status: { in: ['FIRING', 'ACKNOWLEDGED'] },
        },
      });

      if (existingAlert) {
        const alert = await this.prisma.alert.update({
          where: { id: existingAlert.id },
          data: {
            firedAt: new Date(),
          },
        });

        this.logger.info(
          { alertId: alert.id },
          'Alert deduplicated - updated existing'
        );

        return alert;
      }

      const alert = await this.prisma.alert.create({
        data: {
          ...input,
          workspaceId,
          status: 'FIRING',
          firedAt: new Date(),
        },
        include: {
          service: {
            select: { id: true, name: true },
          },
        },
      });

      this.logger.info(
        { alertId: alert.id, severity: alert.severity },
        'Alert created'
      );

      return alert;
    } catch (error) {
      this.handleError(error, 'create');
    }
  }

  async getById(alertId: string) {
    try {
      const alert = await this.prisma.alert.findUnique({
        where: { id: alertId },
        include: {
          service: {
            select: { id: true, name: true },
          },
          acknowledgedBy: {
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

      if (!alert) {
        throw AppError.notFound('Alert');
      }

      return alert;
    } catch (error) {
      this.handleError(error, 'getById');
    }
  }

  async acknowledge(alertId: string, context: ServiceContext) {
    try {
      const alert = await this.prisma.alert.update({
        where: { id: alertId },
        data: {
          status: 'ACKNOWLEDGED',
          acknowledgedAt: new Date(),
          acknowledgedById: context.userId,
        },
        include: {
          service: {
            select: { id: true, name: true },
          },
        },
      });

      this.logger.info(
        { alertId, acknowledgedBy: context.userId },
        'Alert acknowledged'
      );

      return alert;
    } catch (error) {
      this.handleError(error, 'acknowledge');
    }
  }

  async resolve(alertId: string, context: ServiceContext) {
    try {
      const alert = await this.prisma.alert.update({
        where: { id: alertId },
        data: {
          status: 'RESOLVED',
          resolvedAt: new Date(),
        },
        include: {
          service: {
            select: { id: true, name: true },
          },
        },
      });

      this.logger.info(
        { alertId, resolvedBy: context.userId },
        'Alert resolved'
      );

      return alert;
    } catch (error) {
      this.handleError(error, 'resolve');
    }
  }

  async silence(
    alertId: string,
    _durationMinutes: number,
    context: ServiceContext
  ) {
    try {
      const alert = await this.prisma.alert.update({
        where: { id: alertId },
        data: {
          status: 'SILENCED',
        },
      });

      this.logger.info(
        { alertId, silencedBy: context.userId },
        'Alert silenced'
      );

      return alert;
    } catch (error) {
      this.handleError(error, 'silence');
    }
  }

  async createIncidentFromAlert(alertId: string, context: ServiceContext) {
    try {
      const alert = await this.prisma.alert.findUnique({
        where: { id: alertId },
        include: {
          service: true,
        },
      });

      if (!alert) {
        throw AppError.notFound('Alert');
      }

      const lastIncident = await this.prisma.incident.findFirst({
        where: { workspaceId: alert.workspaceId },
        orderBy: { number: 'desc' },
        select: { number: true },
      });

      const nextNumber = (lastIncident?.number ?? 0) + 1;

      const incident = await this.prisma.incident.create({
        data: {
          title: `Incident from Alert: ${alert.name}`,
          description: alert.message,
          severity: alert.severity,
          status: 'OPEN',
          workspaceId: alert.workspaceId,
          serviceId: alert.serviceId,
          number: nextNumber,
          createdById: context.userId!,
        },
      });

      this.logger.info(
        { alertId, incidentId: incident.id, createdBy: context.userId },
        'Incident created from alert'
      );

      return incident;
    } catch (error) {
      this.handleError(error, 'createIncidentFromAlert');
    }
  }

  async getStats(workspaceId: string) {
    try {
      const [
        total,
        firing,
        acknowledged,
        resolved,
        silenced,
        critical,
        high,
      ] = await Promise.all([
        this.prisma.alert.count({ where: { workspaceId } }),
        this.prisma.alert.count({ where: { workspaceId, status: 'FIRING' } }),
        this.prisma.alert.count({ where: { workspaceId, status: 'ACKNOWLEDGED' } }),
        this.prisma.alert.count({ where: { workspaceId, status: 'RESOLVED' } }),
        this.prisma.alert.count({ where: { workspaceId, status: 'SILENCED' } }),
        this.prisma.alert.count({ where: { workspaceId, severity: 'CRITICAL' } }),
        this.prisma.alert.count({ where: { workspaceId, severity: 'HIGH' } }),
      ]);

      return {
        total,
        byStatus: { firing, acknowledged, resolved, silenced },
        bySeverity: { critical, high },
      };
    } catch (error) {
      this.handleError(error, 'getStats');
    }
  }
}

export const alertService = AlertService.getInstance();
