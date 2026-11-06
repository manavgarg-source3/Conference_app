import type { RequestHandler } from 'express';
import { AppError } from '../common/errors/app-error.js';

export const notFoundMiddleware: RequestHandler = (_request, _response, next) => {
  next(new AppError('Route not found', 404, 'ROUTE_NOT_FOUND'));
};
