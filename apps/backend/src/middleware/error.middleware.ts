import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { logger } from '../common/logger/logger.js';
import { AppError } from '../common/errors/app-error.js';

export const errorMiddleware: ErrorRequestHandler = (error: unknown, request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  let statusCode = 500;
  let code = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected error occurred';
  let logKind: 'validation' | 'application' | 'request' | 'unexpected' = 'unexpected';

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
    logKind = 'application';
  } else if (error instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed';
    logKind = 'validation';
  } else if (error instanceof SyntaxError && 'status' in error && error.status === 400) {
    statusCode = 400;
    code = 'INVALID_JSON_BODY';
    message = 'Request body contains invalid JSON';
    logKind = 'request';
  } else if (typeof error === 'object' && error !== null && 'status' in error && error.status === 413) {
    statusCode = 413;
    code = 'REQUEST_TOO_LARGE';
    message = 'Request body exceeds the allowed size';
    logKind = 'request';
  }

  if (logKind === 'unexpected') {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    const errorCode = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
      ? error.code
      : undefined;
    logger.error({ errorName, ...(errorCode ? { errorCode } : {}), requestId: request.requestId, statusCode, code }, 'Request failed');
  } else {
    const level = statusCode >= 500 ? 'error' : 'warn';
    logger[level]({ requestId: request.requestId, statusCode, code }, 'Request rejected');
  }
  response.status(statusCode).json({
    success: false,
    message,
    error: {
      code,
      ...(error instanceof ZodError ? {
        details: error.issues.map((issue) => ({ path: issue.path.map(String).join('.'), message: issue.message })),
      } : {}),
    },
    requestId: request.requestId,
  });
};
