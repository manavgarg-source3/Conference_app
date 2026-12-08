import { z } from 'zod';

export const submitSurveyAnswerSchema = z.object({
  questionId: z.string().uuid(),
  selectedOptions: z.array(z.string()).optional().default([]),
  ratingValue: z.number().int().min(1).max(5).optional().nullable(),
  textValue: z.string().max(2000).optional().nullable(),
  booleanValue: z.boolean().optional().nullable(),
}).strict();

export const submitSurveyResponseSchema = z.object({
  clientSubmissionId: z.string().uuid().optional(),
  answers: z.array(submitSurveyAnswerSchema).min(1, 'At least one answer must be submitted'),
}).strict();

export const surveyQuerySchema = z.object({
  targetType: z.enum(['CONFERENCE', 'SESSION', 'SPEAKER']).optional(),
  sessionId: z.string().uuid().optional(),
  speakerProfileId: z.string().uuid().optional(),
});

export type SubmitSurveyResponseInput = z.infer<typeof submitSurveyResponseSchema>;
export type SubmitSurveyAnswerInput = z.infer<typeof submitSurveyAnswerSchema>;
export type SurveyQueryInput = z.infer<typeof surveyQuerySchema>;