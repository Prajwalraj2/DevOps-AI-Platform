import { Prisma } from '@prisma/client';
import { BaseService, PaginationParams, ServiceContext } from './base.service';
import { AppError } from '../utils/errors';

export interface UpdateOrganizationInput {
  name?: string;
  logo?: string;
  settings?: Prisma.InputJsonValue;
}

export interface InviteMemberInput {
  email: string;
  role: string;
}

export class OrganizationService extends BaseService {
  private static instance: OrganizationService;

  private constructor() {
    super('OrganizationService');
  }

  static getInstance(): OrganizationService {
    if (!OrganizationService.instance) {
      OrganizationService.instance = new OrganizationService();
    }
    return OrganizationService.instance;
  }

  async getById(organizationId: string) {
    try {
      const organization = await this.prisma.organization.findUnique({
        where: { id: organizationId },
        include: {
          _count: {
            select: {
              users: true,
              workspaces: true,
            },
          },
        },
      });

      if (!organization) {
        throw AppError.notFound('Organization');
      }

      return organization;
    } catch (error) {
      this.handleError(error, 'getById');
    }
  }

  async update(
    organizationId: string,
    input: UpdateOrganizationInput,
    context: ServiceContext
  ) {
    try {
      // Verify user has permission
      const user = await this.prisma.user.findUnique({
        where: { id: context.userId },
        select: { role: true, organizationId: true },
      });

      if (!user || user.organizationId !== organizationId) {
        throw AppError.forbidden('Access denied');
      }

      if (!['OWNER', 'ADMIN'].includes(user.role)) {
        throw AppError.forbidden('Only owners and admins can update organization');
      }

      const organization = await this.prisma.organization.update({
        where: { id: organizationId },
        data: input,
      });

      this.logger.info({ organizationId, updatedBy: context.userId }, 'Organization updated');

      return organization;
    } catch (error) {
      this.handleError(error, 'update');
    }
  }

  async getMembers(organizationId: string, pagination: PaginationParams) {
    try {
      const [members, total] = await Promise.all([
        this.prisma.user.findMany({
          where: { organizationId },
          skip: pagination.skip,
          take: pagination.limit,
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            avatar: true,
            role: true,
            status: true,
            createdAt: true,
            lastLoginAt: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.user.count({ where: { organizationId } }),
      ]);

      return this.paginate(members, total, pagination);
    } catch (error) {
      this.handleError(error, 'getMembers');
    }
  }

  async inviteMember(
    organizationId: string,
    input: InviteMemberInput,
    context: ServiceContext
  ) {
    try {
      // Check if user already exists
      const existingUser = await this.prisma.user.findUnique({
        where: { email: input.email },
      });

      if (existingUser) {
        throw AppError.conflict('User with this email already exists');
      }

      // TODO: Create invitation record and send email
      // For now, we'll just log the invitation
      this.logger.info(
        { organizationId, email: input.email, role: input.role, invitedBy: context.userId },
        'Member invited'
      );

      return {
        email: input.email,
        role: input.role,
        status: 'PENDING',
        invitedAt: new Date(),
      };
    } catch (error) {
      this.handleError(error, 'inviteMember');
    }
  }

  async removeMember(
    organizationId: string,
    userId: string,
    context: ServiceContext
  ) {
    try {
      // Cannot remove self
      if (userId === context.userId) {
        throw AppError.badRequest('Cannot remove yourself from organization');
      }

      // Check target user
      const targetUser = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { role: true, organizationId: true },
      });

      if (!targetUser || targetUser.organizationId !== organizationId) {
        throw AppError.notFound('User not found in organization');
      }

      // Cannot remove owner
      if (targetUser.role === 'OWNER') {
        throw AppError.forbidden('Cannot remove organization owner');
      }

      // Deactivate user
      await this.prisma.user.update({
        where: { id: userId },
        data: { status: 'INACTIVE' },
      });

      this.logger.info({ organizationId, userId, removedBy: context.userId }, 'Member removed');
    } catch (error) {
      this.handleError(error, 'removeMember');
    }
  }

  async getStats(organizationId: string) {
    try {
      const [
        userCount,
        workspaceCount,
        serviceCount,
        activeIncidentCount,
      ] = await Promise.all([
        this.prisma.user.count({ where: { organizationId, status: 'ACTIVE' } }),
        this.prisma.workspace.count({ where: { organizationId } }),
        this.prisma.service.count({ 
          where: { workspace: { organizationId } } 
        }),
        this.prisma.incident.count({
          where: {
            workspace: { organizationId },
            status: { in: ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS'] },
          },
        }),
      ]);

      return {
        users: userCount,
        workspaces: workspaceCount,
        services: serviceCount,
        activeIncidents: activeIncidentCount,
      };
    } catch (error) {
      this.handleError(error, 'getStats');
    }
  }
}

export const organizationService = OrganizationService.getInstance();
