import { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger';
import { AppError, ErrorCode } from '../utils/errors';
import { env } from '../config/env';

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
    stack?: string;
  };
  requestId?: string;
}

export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const requestId = req.headers['x-request-id'] as string;

  // Default error values
  let statusCode = 500;
  let errorCode = ErrorCode.INTERNAL_ERROR;
  let message = 'An unexpected error occurred';
  let details: unknown = undefined;

  // Handle AppError (our custom errors)
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    errorCode = err.code;
    message = err.message;
    details = err.details;
  }
  // Handle Prisma errors
  else if (err.name === 'PrismaClientKnownRequestError') {
    statusCode = 400;
    errorCode = ErrorCode.DATABASE_ERROR;
    message = 'Database operation failed';
  }
  // Handle Zod validation errors
  else if (err.name === 'ZodError') {
    statusCode = 400;
    errorCode = ErrorCode.VALIDATION_ERROR;
    message = 'Validation failed';
    details = err;
  }
  // Handle JWT errors
  else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    errorCode = ErrorCode.INVALID_TOKEN;
    message = 'Invalid authentication token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    errorCode = ErrorCode.TOKEN_EXPIRED;
    message = 'Authentication token has expired';
  }

  // Log the error
  logger.error(
    {
      err,
      requestId,
      method: req.method,
      url: req.originalUrl,
      statusCode,
      errorCode,
    },
    `Error: ${message}`
  );

  // Build response
  const response: ErrorResponse = {
    success: false,
    error: {
      code: errorCode,
      message,
      details: env.NODE_ENV === 'development' ? details : undefined,
      stack: env.NODE_ENV === 'development' ? err.stack : undefined,
    },
    requestId,
  };

  res.status(statusCode).json(response);
};
