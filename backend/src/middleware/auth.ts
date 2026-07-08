import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError, ErrorCode } from '../utils/errors';
import { prisma } from '../config/database';

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
  organizationId: string;
  iat?: number;
  exp?: number;
}

export interface WorkspaceContext {
  id: string;
  name?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      workspace?: WorkspaceContext;
      workspaceId?: string;
      isInternalService?: boolean; // Flag for internal service requests
    }
  }
}

export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Check for internal API key first (for AI service)
    const apiKey = req.headers['x-api-key'] as string;
    if (apiKey && env.INTERNAL_API_KEY && apiKey === env.INTERNAL_API_KEY) {
      // Internal service request - bypass user authentication
      req.isInternalService = true;
      return next();
    }

    // Normal JWT authentication
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required', 401, ErrorCode.UNAUTHORIZED);
    }

    const token = authHeader.substring(7);

    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;

    // Verify user still exists and is active
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, email: true, status: true },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('User not found or inactive', 401, ErrorCode.UNAUTHORIZED);
    }

    req.user = decoded;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
    } else if (error instanceof jwt.JsonWebTokenError) {
      next(new AppError('Invalid token', 401, ErrorCode.INVALID_TOKEN));
    } else if (error instanceof jwt.TokenExpiredError) {
      next(new AppError('Token expired', 401, ErrorCode.TOKEN_EXPIRED));
    } else {
      next(new AppError('Authentication failed', 401, ErrorCode.UNAUTHORIZED));
    }
  }
};

// Optional authentication - doesn't fail if no token
export const optionalAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
      req.user = decoded;
    }

    next();
  } catch {
    // Silently continue without user
    next();
  }
};

// Workspace context middleware
export const requireWorkspace = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const workspaceId = req.headers['x-workspace-id'] as string;

  if (!workspaceId) {
    return next(new AppError('Workspace ID required', 400, ErrorCode.VALIDATION_ERROR));
  }

  // Internal service requests: just validate workspace exists
  if (req.isInternalService) {
    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true },
    });

    if (!workspace) {
      return next(new AppError('Workspace not found', 404, ErrorCode.NOT_FOUND));
    }

    req.workspace = { id: workspace.id, name: workspace.name };
    req.workspaceId = workspaceId;
    return next();
  }

  // Verify user has access to workspace
  if (req.user) {
    const membership = await prisma.workspaceMember.findFirst({
      where: {
        workspaceId,
        userId: req.user.userId,
      },
      include: {
        workspace: {
          select: { id: true, name: true },
        },
      },
    });

    if (!membership) {
      return next(new AppError('Access denied to workspace', 403, ErrorCode.FORBIDDEN));
    }

    req.workspace = {
      id: membership.workspace.id,
      name: membership.workspace.name,
    };
  }

  req.workspaceId = workspaceId;
  next();
};

// Role-based access control
export const requireRole = (...roles: string[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, ErrorCode.UNAUTHORIZED));
    }

    if (!roles.includes(req.user.role)) {
      return next(
        new AppError('Insufficient permissions', 403, ErrorCode.FORBIDDEN, {
          requiredRoles: roles,
          currentRole: req.user.role,
        })
      );
    }

    next();
  };
};

// Permission-based access control
export const requirePermission = (...permissions: string[]) => {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, ErrorCode.UNAUTHORIZED));
    }

    // Get user's permissions from database
    const userPermissions = await getUserPermissions(req.user.userId, req.workspaceId);

    const hasPermission = permissions.some((p) => userPermissions.includes(p));

    if (!hasPermission) {
      return next(
        new AppError('Insufficient permissions', 403, ErrorCode.FORBIDDEN, {
          requiredPermissions: permissions,
        })
      );
    }

    next();
  };
};

async function getUserPermissions(userId: string, workspaceId?: string): Promise<string[]> {
  // Implementation to fetch user permissions from database
  // This would typically join User -> WorkspaceMember -> Role -> RolePermission -> Permission
  const permissions: string[] = [];

  if (workspaceId) {
    const member = await prisma.workspaceMember.findFirst({
      where: { userId, workspaceId },
      include: {
        role: {
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        },
      },
    });

    if (member?.role?.permissions) {
      permissions.push(...member.role.permissions.map((rp) => rp.permission.name));
    }
  }

  return permissions;
}
