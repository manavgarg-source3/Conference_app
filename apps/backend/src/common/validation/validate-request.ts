import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

export interface RequestParts {
  body: unknown;
  params: Record<string, string | string[]>;
  query: Record<string, unknown>;
}

export function validateRequest<T extends RequestParts>(schema: ZodType<T>): RequestHandler {
  return (request, response, next) => {
    const result = schema.safeParse({ body: request.body, params: request.params, query: request.query });
    if (!result.success) {
      next(result.error);
      return;
    }
    response.locals.validatedRequest = result.data;
    next();
  };
}
