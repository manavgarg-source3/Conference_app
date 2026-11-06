import express from 'express';
import { z } from 'zod';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorMiddleware } from '../../src/middleware/error.middleware.js';
import { requestIdMiddleware } from '../../src/middleware/request-id.middleware.js';
import { validateRequest, type RequestParts } from '../../src/common/validation/validate-request.js';

const payloadSchema = z.object({
  body: z.object({ name: z.string().min(1) }),
  params: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  query: z.record(z.string(), z.unknown()),
}) satisfies z.ZodType<RequestParts>;

describe('request validation middleware', () => {
  it('returns a safe validation error response for invalid input', async () => {
    const app = express();
    app.use(requestIdMiddleware, express.json());
    app.post('/items', validateRequest(payloadSchema), (_request, response) => response.sendStatus(204));
    app.use(errorMiddleware);

    const response = await request(app).post('/items').send({ name: '' }).expect(400);
    expect(response.body).toMatchObject({
      success: false,
      message: 'Request validation failed',
      error: { code: 'VALIDATION_ERROR' },
    });
    expect(response.body.error).not.toHaveProperty('issues');
  });
});
