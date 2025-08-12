import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

// Global error handler middleware
export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const logger = (req as any).logger || console;

  // Handle Zod validation errors
  if (error instanceof ZodError) {
    const validationErrors = error.errors.map(err => ({
      field: err.path.join('.'),
      message: err.message,
    }));

    logger.warn({ validationErrors }, 'Validation error');
    res.status(400).json({
      error: 'Validation failed',
      details: validationErrors,
    });
    return;
  }

  // Handle operational errors
  if (error instanceof AppError) {
    logger.warn({ error: error.message, statusCode: error.statusCode }, 'Operational error');
    res.status(error.statusCode).json({
      error: error.message,
    });
    return;
  }

  // Handle unexpected errors
  logger.error({ error: error.message, stack: error.stack }, 'Unexpected error');
  res.status(500).json({
    error: 'Internal server error',
  });
};

// 404 handler
export const notFoundHandler = (req: Request, res: Response): void => {
  const logger = (req as any).logger || console;
  logger.warn({ method: req.method, url: req.url }, 'Route not found');
  
  res.status(404).json({
    error: 'Route not found',
    method: req.method,
    url: req.url,
  });
};

// Async error wrapper
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
