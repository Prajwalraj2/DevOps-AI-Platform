import { Prisma, UserStatus } from '@prisma/client';
import { BaseService, PaginationParams, PaginatedResult, ServiceContext } from './base.service';
import { AppError, ErrorCode } from '../utils/errors';

export interface UserListFilters {
  status?: UserStatus;
  role?: string;
  search?: string;
}

export interface UpdateUserInput {
  firstName?: string;
  lastName?: string;
  avatar?: string;
  timezone?: string;
}

export interface UserResponse {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatar: string | null;
  role: string;
  status: UserStatus;
  createdAt: Date;
  lastLoginAt: Date | null;
}

export class UserService extends BaseService {
  private static instance: UserService;

  private constructor() {
    super('UserService');
  }

  static getInstance(): UserService {
    if (!UserService.instance) {
      UserService.instance = new UserService();
    }
    return UserService.instance;
  }

  async list(
    organizationId: string,
    pagination: PaginationParams,
    filters?: UserListFilters
  ): Promise<PaginatedResult<UserResponse>> {
    try {
      const where: Prisma.UserWhereInput = {
        organizationId,
      };

      if (filters?.status) {
        where.status = filters.status;
      }

      if (filters?.role) {
        where.role = filters.role;
      }

      if (filters?.search) {
        where.OR = [
          { email: { contains: filters.search, mode: 'insensitive' } },
          { firstName: { contains: filters.search, mode: 'insensitive' } },
          { lastName: { contains: filters.search, mode: 'insensitive' } },
        ];
      }

      const [users, total] = await Promise.all([
        this.prisma.user.findMany({
          where,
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
        this.prisma.user.count({ where }),
      ]);

      return this.paginate(users, total, pagination);
    } catch (error) {
      this.handleError(error, 'list');
    }
  }

  async getById(userId: string, context?: ServiceContext): Promise<UserResponse & { organization?: { id: string; name: string } }> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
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
          organization: {
            select: { id: true, name: true },
          },
        },
      });

      if (!user) {
        throw AppError.notFound('User');
      }

      // Check if requester has access (same org)
      if (context?.organizationId && user.organization.id !== context.organizationId) {
        throw AppError.forbidden('Cannot access users from another organization');
      }

      return user;
    } catch (error) {
      this.handleError(error, 'getById');
    }
  }

  async update(
    userId: string,
    input: UpdateUserInput,
    context: ServiceContext
  ): Promise<UserResponse> {
    try {
      // Check if user can update
      const canUpdate = 
        userId === context.userId ||
        ['ADMIN', 'OWNER'].includes(context.userId || '');

      if (!canUpdate) {
        // Check if requesting user is admin/owner
        const requestingUser = await this.prisma.user.findUnique({
          where: { id: context.userId },
          select: { role: true },
        });

        if (!requestingUser || !['ADMIN', 'OWNER'].includes(requestingUser.role)) {
          throw AppError.forbidden('Cannot update this user');
        }
      }

      const user = await this.prisma.user.update({
        where: { id: userId },
        data: input,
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
      });

      this.logger.info({ userId, updatedBy: context.userId }, 'User updated');

      return user;
    } catch (error) {
      this.handleError(error, 'update');
    }
  }

  async updateRole(
    userId: string,
    role: string,
    context: ServiceContext
  ): Promise<UserResponse> {
    try {
      // Only owners and admins can change roles
      const requestingUser = await this.prisma.user.findUnique({
        where: { id: context.userId },
        select: { role: true },
      });

      if (!requestingUser || !['ADMIN', 'OWNER'].includes(requestingUser.role)) {
        throw AppError.forbidden('Only admins can change user roles');
      }

      // Cannot demote owners unless you're the owner
      const targetUser = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { role: true },
      });

      if (targetUser?.role === 'OWNER' && requestingUser.role !== 'OWNER') {
        throw AppError.forbidden('Cannot change owner role');
      }

      const user = await this.prisma.user.update({
        where: { id: userId },
        data: { role },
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
      });

      this.logger.info({ userId, newRole: role, changedBy: context.userId }, 'User role updated');

      return user;
    } catch (error) {
      this.handleError(error, 'updateRole');
    }
  }

  async deactivate(userId: string, context: ServiceContext): Promise<void> {
    try {
      // Check permissions
      const requestingUser = await this.prisma.user.findUnique({
        where: { id: context.userId },
        select: { role: true },
      });

      if (!requestingUser || !['ADMIN', 'OWNER'].includes(requestingUser.role)) {
        throw AppError.forbidden('Only admins can deactivate users');
      }

      // Cannot deactivate self
      if (userId === context.userId) {
        throw AppError.badRequest('Cannot deactivate your own account');
      }

      // Cannot deactivate owner
      const targetUser = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { role: true },
      });

      if (targetUser?.role === 'OWNER') {
        throw AppError.forbidden('Cannot deactivate organization owner');
      }

      await this.prisma.user.update({
        where: { id: userId },
        data: { status: 'INACTIVE' },
      });

      this.logger.info({ userId, deactivatedBy: context.userId }, 'User deactivated');
    } catch (error) {
      this.handleError(error, 'deactivate');
    }
  }

  async reactivate(userId: string, context: ServiceContext): Promise<void> {
    try {
      // Check permissions
      const requestingUser = await this.prisma.user.findUnique({
        where: { id: context.userId },
        select: { role: true },
      });

      if (!requestingUser || !['ADMIN', 'OWNER'].includes(requestingUser.role)) {
        throw AppError.forbidden('Only admins can reactivate users');
      }

      await this.prisma.user.update({
        where: { id: userId },
        data: { status: 'ACTIVE' },
      });

      this.logger.info({ userId, reactivatedBy: context.userId }, 'User reactivated');
    } catch (error) {
      this.handleError(error, 'reactivate');
    }
  }

  async getWorkspaces(userId: string) {
    try {
      const memberships = await this.prisma.workspaceMember.findMany({
        where: { userId },
        include: {
          workspace: {
            select: {
              id: true,
              name: true,
              description: true,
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

      return memberships.map((m) => ({
        ...m.workspace,
        role: m.role,
        joinedAt: m.createdAt,
      }));
    } catch (error) {
      this.handleError(error, 'getWorkspaces');
    }
  }
}

export const userService = UserService.getInstance();
