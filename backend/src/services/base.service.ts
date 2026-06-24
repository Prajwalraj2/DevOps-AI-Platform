import { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../config/database';
import { AppError, ErrorCode } from '../utils/errors';
import { createLogger } from '../config/logger';

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface ServiceContext {
  userId?: string;
  workspaceId?: string;
  organizationId?: string;
  requestId?: string;
}

export abstract class BaseService {
  protected prisma: PrismaClient;
  protected logger: ReturnType<typeof createLogger>;

  constructor(serviceName: string) {
    this.prisma = prisma;
    this.logger = createLogger(serviceName);
  }

  protected paginate<T>(
    data: T[],
    total: number,
    params: PaginationParams
  ): PaginatedResult<T> {
    const totalPages = Math.ceil(total / params.limit);
    
    return {
      data,
      pagination: {
        page: params.page,
        limit: params.limit,
        total,
        totalPages,
        hasNext: params.page < totalPages,
        hasPrev: params.page > 1,
      },
    };
  }

  protected handleError(error: unknown, operation: string): never {
    this.logger.error({ err: error }, `Error in ${operation}`);

    if (error instanceof AppError) {
      throw error;
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      switch (error.code) {
        case 'P2002':
          throw new AppError(
            'A record with this value already exists',
            409,
            ErrorCode.ALREADY_EXISTS,
            { fields: error.meta?.target }
          );
        case 'P2025':
          throw new AppError('Record not found', 404, ErrorCode.NOT_FOUND);
        case 'P2003':
          throw new AppError(
            'Related record not found',
            400,
            ErrorCode.VALIDATION_ERROR,
            { constraint: error.meta?.field_name }
          );
        default:
          throw new AppError(
            'Database operation failed',
            500,
            ErrorCode.DATABASE_ERROR,
            { code: error.code }
          );
      }
    }

    if (error instanceof Prisma.PrismaClientValidationError) {
      throw new AppError(
        'Invalid data provided',
        400,
        ErrorCode.VALIDATION_ERROR
      );
    }

    throw new AppError(
      'An unexpected error occurred',
      500,
      ErrorCode.INTERNAL_ERROR
    );
  }

  protected async executeInTransaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>
  ): Promise<T> {
    return this.prisma.$transaction(fn);
  }
}
