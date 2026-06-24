import { Prisma } from '@prisma/client';
import { BaseService, PaginationParams, PaginatedResult, ServiceContext } from './base.service';
import { AppError } from '../utils/errors';

export interface CreateWorkspaceInput {
  name: string;
  description?: string;
  settings?: Prisma.InputJsonValue;
}

export interface UpdateWorkspaceInput {
  name?: string;
  description?: string;
  settings?: Prisma.InputJsonValue;
}

export interface AddMemberInput {
  userId: string;
  roleId: string;
}

export class WorkspaceService extends BaseService {
  private static instance: WorkspaceService;

  private constructor() {
    super('WorkspaceService');
  }

  static getInstance(): WorkspaceService {
    if (!WorkspaceService.instance) {
      WorkspaceService.instance = new WorkspaceService();
    }
    return WorkspaceService.instance;
  }

  async list(organizationId: string, userId: string, pagination: PaginationParams) {
    try {
      const where: Prisma.WorkspaceWhereInput = {
        organizationId,
        members: { some: { userId } },
      };

      const [workspaces, total] = await Promise.all([
        this.prisma.workspace.findMany({
          where,
          skip: pagination.skip,
          take: pagination.limit,
          include: {
            _count: {
              select: {
                services: true,
                members: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.workspace.count({ where }),
      ]);

      return this.paginate(workspaces, total, pagination);
    } catch (error) {
      this.handleError(error, 'list');
    }
  }

  async create(
    organizationId: string,
    input: CreateWorkspaceInput,
    context: ServiceContext
  ) {
    try {
      const workspace = await this.executeInTransaction(async (tx) => {
        const ws = await tx.workspace.create({
          data: {
            ...input,
            organizationId,
          },
        });

        // Create default admin role
        const adminRole = await tx.role.create({
          data: {
            name: 'Admin',
            description: 'Full workspace access',
            workspaceId: ws.id,
            isSystem: true,
          },
        });

        // Add creator as admin
        await tx.workspaceMember.create({
          data: {
            userId: context.userId!,
            workspaceId: ws.id,
            roleId: adminRole.id,
          },
        });

        return ws;
      });

      this.logger.info({ workspaceId: workspace.id, createdBy: context.userId }, 'Workspace created');

      return workspace;
    } catch (error) {
      this.handleError(error, 'create');
    }
  }

  async getById(workspaceId: string, context: ServiceContext) {
    try {
      // Check access
      const hasAccess = await this.checkAccess(workspaceId, context.userId!);
      if (!hasAccess) {
        throw AppError.forbidden('Access denied to workspace');
      }

      const workspace = await this.prisma.workspace.findUnique({
        where: { id: workspaceId },
        include: {
          _count: {
            select: {
              services: true,
              members: true,
              incidents: true,
              deployments: true,
            },
          },
        },
      });

      if (!workspace) {
        throw AppError.notFound('Workspace');
      }

      return workspace;
    } catch (error) {
      this.handleError(error, 'getById');
    }
  }

  async update(
    workspaceId: string,
    input: UpdateWorkspaceInput,
    context: ServiceContext
  ) {
    try {
      // Check admin access
      const isAdmin = await this.checkAdminAccess(workspaceId, context.userId!);
      if (!isAdmin) {
        throw AppError.forbidden('Only workspace admins can update');
      }

      const workspace = await this.prisma.workspace.update({
        where: { id: workspaceId },
        data: input,
      });

      this.logger.info({ workspaceId, updatedBy: context.userId }, 'Workspace updated');

      return workspace;
    } catch (error) {
      this.handleError(error, 'update');
    }
  }

  async delete(workspaceId: string, context: ServiceContext) {
    try {
      // Check admin access
      const isAdmin = await this.checkAdminAccess(workspaceId, context.userId!);
      if (!isAdmin) {
        throw AppError.forbidden('Only workspace admins can delete');
      }

      // Soft delete or hard delete based on business rules
      await this.prisma.workspace.delete({
        where: { id: workspaceId },
      });

      this.logger.info({ workspaceId, deletedBy: context.userId }, 'Workspace deleted');
    } catch (error) {
      this.handleError(error, 'delete');
    }
  }

  async getMembers(workspaceId: string, context: ServiceContext) {
    try {
      const hasAccess = await this.checkAccess(workspaceId, context.userId!);
      if (!hasAccess) {
        throw AppError.forbidden('Access denied to workspace');
      }

      const members = await this.prisma.workspaceMember.findMany({
        where: { workspaceId },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
              avatar: true,
            },
          },
          role: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      return members.map((m) => ({
        ...m.user,
        role: m.role,
        joinedAt: m.createdAt,
      }));
    } catch (error) {
      this.handleError(error, 'getMembers');
    }
  }

  async addMember(
    workspaceId: string,
    input: AddMemberInput,
    context: ServiceContext
  ) {
    try {
      const isAdmin = await this.checkAdminAccess(workspaceId, context.userId!);
      if (!isAdmin) {
        throw AppError.forbidden('Only workspace admins can add members');
      }

      // Check if already a member
      const existing = await this.prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId,
            userId: input.userId,
          },
        },
      });

      if (existing) {
        throw AppError.conflict('User is already a member of this workspace');
      }

      const member = await this.prisma.workspaceMember.create({
        data: {
          workspaceId,
          userId: input.userId,
          roleId: input.roleId,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
          role: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      this.logger.info(
        { workspaceId, userId: input.userId, addedBy: context.userId },
        'Member added to workspace'
      );

      return member;
    } catch (error) {
      this.handleError(error, 'addMember');
    }
  }

  async removeMember(
    workspaceId: string,
    userId: string,
    context: ServiceContext
  ) {
    try {
      const isAdmin = await this.checkAdminAccess(workspaceId, context.userId!);
      if (!isAdmin) {
        throw AppError.forbidden('Only workspace admins can remove members');
      }

      // Cannot remove self
      if (userId === context.userId) {
        throw AppError.badRequest('Cannot remove yourself from workspace');
      }

      await this.prisma.workspaceMember.delete({
        where: {
          workspaceId_userId: {
            workspaceId,
            userId,
          },
        },
      });

      this.logger.info(
        { workspaceId, userId, removedBy: context.userId },
        'Member removed from workspace'
      );
    } catch (error) {
      this.handleError(error, 'removeMember');
    }
  }

  async updateMemberRole(
    workspaceId: string,
    userId: string,
    roleId: string,
    context: ServiceContext
  ) {
    try {
      const isAdmin = await this.checkAdminAccess(workspaceId, context.userId!);
      if (!isAdmin) {
        throw AppError.forbidden('Only workspace admins can change roles');
      }

      const member = await this.prisma.workspaceMember.update({
        where: {
          workspaceId_userId: {
            workspaceId,
            userId,
          },
        },
        data: { roleId },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
          role: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      this.logger.info(
        { workspaceId, userId, newRoleId: roleId, changedBy: context.userId },
        'Member role updated'
      );

      return member;
    } catch (error) {
      this.handleError(error, 'updateMemberRole');
    }
  }

  async getRoles(workspaceId: string) {
    try {
      const roles = await this.prisma.role.findMany({
        where: { workspaceId },
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
          _count: {
            select: { members: true },
          },
        },
      });

      return roles;
    } catch (error) {
      this.handleError(error, 'getRoles');
    }
  }

  private async checkAccess(workspaceId: string, userId: string): Promise<boolean> {
    const membership = await this.prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId,
        },
      },
    });

    return !!membership;
  }

  private async checkAdminAccess(workspaceId: string, userId: string): Promise<boolean> {
    const membership = await this.prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId,
        },
      },
      include: {
        role: true,
      },
    });

    if (!membership) return false;

    // Check if role is admin (by name or by having all permissions)
    return membership.role.name === 'Admin' || membership.role.isSystem;
  }
}

export const workspaceService = WorkspaceService.getInstance();
