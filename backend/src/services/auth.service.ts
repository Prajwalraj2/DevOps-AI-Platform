import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '@prisma/client';
import { BaseService, ServiceContext } from './base.service';
import { env } from '../config/env';
import { AppError, ErrorCode } from '../utils/errors';
import { cacheGet, cacheSet, cacheDelete } from '../config/redis';

export interface RegisterInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  organizationName?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface AuthResult {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    avatar: string | null;
  };
  organization: {
    id: string;
    name: string;
  };
  workspace?: {
    id: string;
    name: string;
  };
  tokens: AuthTokens;
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
  organizationId: string;
}

export class AuthService extends BaseService {
  private static instance: AuthService;

  private constructor() {
    super('AuthService');
  }

  static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  async register(input: RegisterInput): Promise<AuthResult> {
    try {
      const existingUser = await this.prisma.user.findUnique({
        where: { email: input.email },
      });

      if (existingUser) {
        throw new AppError('User already exists', 409, ErrorCode.ALREADY_EXISTS);
      }

      const hashedPassword = await bcrypt.hash(input.password, 12);
      const orgName = input.organizationName || `${input.firstName}'s Organization`;

      const result = await this.executeInTransaction(async (tx) => {
        const organization = await tx.organization.create({
          data: {
            name: orgName,
            slug: this.generateSlug(orgName),
            plan: 'FREE',
          },
        });

        const user = await tx.user.create({
          data: {
            email: input.email,
            password: hashedPassword,
            firstName: input.firstName,
            lastName: input.lastName,
            role: 'OWNER',
            status: 'ACTIVE',
            organizationId: organization.id,
          },
        });

        const workspace = await tx.workspace.create({
          data: {
            name: 'Default Workspace',
            organizationId: organization.id,
          },
        });

        const adminRole = await tx.role.create({
          data: {
            name: 'Admin',
            description: 'Full workspace access',
            workspaceId: workspace.id,
            isSystem: true,
          },
        });

        await tx.workspaceMember.create({
          data: {
            userId: user.id,
            workspaceId: workspace.id,
            roleId: adminRole.id,
          },
        });

        return { user, organization, workspace };
      });

      const tokens = this.generateTokens({
        userId: result.user.id,
        email: result.user.email,
        role: result.user.role,
        organizationId: result.organization.id,
      });

      this.logger.info({ userId: result.user.id }, 'User registered successfully');

      return {
        user: {
          id: result.user.id,
          email: result.user.email,
          firstName: result.user.firstName,
          lastName: result.user.lastName,
          role: result.user.role,
          avatar: result.user.avatar,
        },
        organization: {
          id: result.organization.id,
          name: result.organization.name,
        },
        workspace: {
          id: result.workspace.id,
          name: result.workspace.name,
        },
        tokens,
      };
    } catch (error) {
      this.handleError(error, 'register');
    }
  }

  async login(input: LoginInput): Promise<AuthResult> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { email: input.email },
        include: {
          organization: { select: { id: true, name: true } },
        },
      });

      if (!user) {
        throw new AppError('Invalid credentials', 401, ErrorCode.INVALID_CREDENTIALS);
      }

      const isPasswordValid = await bcrypt.compare(input.password, user.password);

      if (!isPasswordValid) {
        throw new AppError('Invalid credentials', 401, ErrorCode.INVALID_CREDENTIALS);
      }

      if (user.status !== 'ACTIVE') {
        throw new AppError('Account is not active', 401, ErrorCode.UNAUTHORIZED);
      }

      await this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });

      const tokens = this.generateTokens({
        userId: user.id,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
      });

      this.logger.info({ userId: user.id }, 'User logged in');

      return {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          avatar: user.avatar,
        },
        organization: user.organization,
        tokens,
      };
    } catch (error) {
      this.handleError(error, 'login');
    }
  }

  async refreshTokens(refreshToken: string): Promise<AuthTokens> {
    try {
      const decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as JwtPayload;

      // Check if token is blacklisted
      const isBlacklisted = await cacheGet<boolean>(`blacklist:${refreshToken}`);
      if (isBlacklisted) {
        throw new AppError('Token has been revoked', 401, ErrorCode.INVALID_TOKEN);
      }

      const user = await this.prisma.user.findUnique({
        where: { id: decoded.userId },
      });

      if (!user || user.status !== 'ACTIVE') {
        throw new AppError('User not found or inactive', 401, ErrorCode.INVALID_TOKEN);
      }

      // Blacklist old refresh token
      await cacheSet(`blacklist:${refreshToken}`, true, 60 * 60 * 24 * 7);

      const tokens = this.generateTokens({
        userId: user.id,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
      });

      this.logger.info({ userId: user.id }, 'Tokens refreshed');

      return tokens;
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        throw new AppError('Invalid refresh token', 401, ErrorCode.INVALID_TOKEN);
      }
      if (error instanceof jwt.TokenExpiredError) {
        throw new AppError('Refresh token expired', 401, ErrorCode.TOKEN_EXPIRED);
      }
      this.handleError(error, 'refreshTokens');
    }
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      // Blacklist the refresh token
      await cacheSet(`blacklist:${refreshToken}`, true, 60 * 60 * 24 * 7);
      this.logger.info('User logged out');
    } catch (error) {
      this.handleError(error, 'logout');
    }
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        throw AppError.notFound('User');
      }

      const isValid = await bcrypt.compare(currentPassword, user.password);

      if (!isValid) {
        throw new AppError('Current password is incorrect', 400, ErrorCode.INVALID_CREDENTIALS);
      }

      const hashedPassword = await bcrypt.hash(newPassword, 12);

      await this.prisma.user.update({
        where: { id: userId },
        data: { password: hashedPassword },
      });

      this.logger.info({ userId }, 'Password changed');
    } catch (error) {
      this.handleError(error, 'changePassword');
    }
  }

  async getCurrentUser(userId: string) {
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
          timezone: true,
          createdAt: true,
          lastLoginAt: true,
          organization: {
            select: { id: true, name: true, plan: true },
          },
        },
      });

      if (!user) {
        throw AppError.notFound('User');
      }

      const workspaces = await this.prisma.workspaceMember.findMany({
        where: { userId },
        include: {
          workspace: { select: { id: true, name: true } },
          role: { select: { id: true, name: true } },
        },
      });

      return {
        ...user,
        workspaces: workspaces.map((w) => ({
          ...w.workspace,
          role: w.role,
        })),
      };
    } catch (error) {
      this.handleError(error, 'getCurrentUser');
    }
  }

  async verifyToken(token: string): Promise<JwtPayload> {
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new AppError('Token expired', 401, ErrorCode.TOKEN_EXPIRED);
      }
      throw new AppError('Invalid token', 401, ErrorCode.INVALID_TOKEN);
    }
  }

  private generateTokens(payload: JwtPayload): AuthTokens {
    const accessToken = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    });

    const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: env.JWT_EXPIRES_IN,
    };
  }

  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') + 
      '-' + 
      Math.random().toString(36).substring(2, 8);
  }
}

export const authService = AuthService.getInstance();
