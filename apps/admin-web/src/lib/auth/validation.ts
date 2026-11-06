import { z } from 'zod';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or registration ID.').max(320, 'Enter a valid identifier.'),
  password: z.string().min(1, 'Enter your password.').max(1024, 'Enter a valid password.'),
  conferenceEditionId: z.string().trim().optional(),
}).strict().superRefine((data, ctx) => {
  const isEmail = emailPattern.test(data.identifier);
  if (!isEmail) {
    if (!data.conferenceEditionId || data.conferenceEditionId.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['conferenceEditionId'],
        message: 'Conference edition ID is required when signing in with a registration ID.',
      });
    } else if (!uuidPattern.test(data.conferenceEditionId)) {
      ctx.addIssue({
        code: 'custom',
        path: ['conferenceEditionId'],
        message: 'Conference edition ID must be a valid UUID.',
      });
    }
  } else if (data.conferenceEditionId && data.conferenceEditionId.length > 0 && !uuidPattern.test(data.conferenceEditionId)) {
    ctx.addIssue({
      code: 'custom',
      path: ['conferenceEditionId'],
      message: 'Conference edition ID must be a valid UUID.',
    });
  }
});

export type LoginFormValues = z.infer<typeof loginSchema>;
