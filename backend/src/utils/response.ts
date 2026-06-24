import { Response, Request } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  meta?: PaginationMeta;
  message?: string;
  requestId?: string;
}

export const sendSuccess = <T>(
  res: Response,
  data: T,
  statusCode: number = 200,
  message?: string
): Response => {
  const response: ApiResponse<T> = {
    success: true,
    data,
    message,
    requestId: res.req?.headers['x-request-id'] as string,
  };

  return res.status(statusCode).json(response);
};

export const sendPaginated = <T>(
  res: Response,
  data: T[],
  pagination: { page: number; limit: number; total: number },
  statusCode: number = 200
): Response => {
  const totalPages = Math.ceil(pagination.total / pagination.limit);

  const response: ApiResponse<T[]> = {
    success: true,
    data,
    meta: {
      page: pagination.page,
      limit: pagination.limit,
      total: pagination.total,
      totalPages,
      hasNext: pagination.page < totalPages,
      hasPrev: pagination.page > 1,
    },
    requestId: res.req?.headers['x-request-id'] as string,
  };

  return res.status(statusCode).json(response);
};

export const sendCreated = <T>(res: Response, data: T, message?: string): Response => {
  return sendSuccess(res, data, 201, message || 'Resource created successfully');
};

export const sendNoContent = (res: Response): Response => {
  return res.status(204).send();
};

export const sendDeleted = (res: Response): Response => {
  return sendSuccess(res, null, 200, 'Resource deleted successfully');
};

// Pagination helper
export const getPagination = (
  req: Request
): { page: number; limit: number; skip: number } => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
  const skip = (page - 1) * limit;

  return { page, limit, skip };
};

// Sort helper
export const getSort = (
  req: Request,
  allowedFields: string[],
  defaultField: string = 'createdAt'
): { field: string; order: 'asc' | 'desc' } => {
  const sortBy = req.query.sortBy as string;
  const sortOrder = req.query.sortOrder as string;

  const field = allowedFields.includes(sortBy) ? sortBy : defaultField;
  const order = sortOrder === 'asc' ? 'asc' : 'desc';

  return { field, order };
};
