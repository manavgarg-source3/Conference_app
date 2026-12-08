import { z } from 'zod';

export const STAFF_TIERS = [
  'CHAIRPERSON',
  'DIRECTOR',
  'MANAGER',
  'COORDINATOR',
  'OPERATIONS',
  'SUPPORT',
] as const;

export type StaffTierValue = (typeof STAFF_TIERS)[number];

const optionalTrimmedString = (max: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().max(max).nullable().optional(),
  );

const optionalHttpUrl = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
  z
    .string()
    .trim()
    .max(2048)
    .refine(
      (value) => {
        try {
          const url = new URL(value);
          return url.protocol === 'http:' || url.protocol === 'https:';
        } catch {
          return false;
        }
      },
      { message: 'Must be a valid http:// or https:// URL' },
    )
    .nullable()
    .optional(),
);

export const staffListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(120).optional(),
    role: z.string().trim().max(64).optional(),
    tier: z.enum(STAFF_TIERS).optional(),
    department: z.string().trim().max(160).optional(),
    status: z.enum(['ACTIVE', 'PENDING', 'SUSPENDED', 'CANCELLED', 'INACTIVE']).optional(),
    sortBy: z.enum(['displayOrder', 'name', 'createdAt', 'registrationId']).default('displayOrder'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  })
  .strict();

export type StaffListQuery = z.infer<typeof staffListQuerySchema>;

export const createStaffSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required').max(100),
    lastName: optionalTrimmedString(100),
    email: z.string().trim().email('Valid email address is required').max(320),
    registrationId: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z
        .string()
        .trim()
        .min(2)
        .max(80)
        .regex(/^[A-Za-z0-9_-]+$/, 'Registration ID may only contain letters, numbers, hyphens, and underscores')
        .optional(),
    ),
    phone: optionalTrimmedString(32),
    accountSetupMode: z.enum(['INVITATION', 'PASSWORD']).default('INVITATION'),
    password: z.preprocess(
      (val) => (typeof val === 'string' && val === '' ? undefined : val),
      z.string().min(12, 'Password must be at least 12 characters').max(1024).optional(),
    ),
    designation: optionalTrimmedString(160),
    department: optionalTrimmedString(160),
    staffTier: z.enum(STAFF_TIERS).default('COORDINATOR'),
    roleCode: z.string().trim().min(1).max(64).optional(),
    displayOrder: z.coerce.number().int().min(0).max(100_000).optional(),
    linkedinUrl: optionalHttpUrl,
    academicProfileUrl: optionalHttpUrl,
    googleScholarUrl: optionalHttpUrl,
    showOnMobileApp: z.boolean().default(false),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.accountSetupMode === 'PASSWORD' && !data.password) {
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Password is required when creating a staff member with an immediate password',
      });
    }
    if (data.accountSetupMode === 'INVITATION' && data.password) {
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Do not send a password when onboarding via secure invitation',
      });
    }
  });

export type CreateStaffInput = z.infer<typeof createStaffSchema>;

export const updateStaffSchema = z
  .object({
    firstName: z.string().trim().min(1).max(100).optional(),
    lastName: optionalTrimmedString(100),
    phone: optionalTrimmedString(32),
    designation: optionalTrimmedString(160),
    department: optionalTrimmedString(160),
    staffTier: z.enum(STAFF_TIERS).optional(),
    roleCode: z.string().trim().min(1).max(64).optional(),
    displayOrder: z.coerce.number().int().min(0).max(100_000).optional(),
    linkedinUrl: optionalHttpUrl,
    academicProfileUrl: optionalHttpUrl,
    googleScholarUrl: optionalHttpUrl,
    showOnMobileApp: z.boolean().optional(),
    expectedVersion: z.coerce.number().int().min(1).optional(),
  })
  .strict();

export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;

export const updateStaffStatusSchema = z
  .object({
    isActive: z.boolean(),
    reason: z.string().trim().min(2, 'Operational reason is required').max(300),
    expectedVersion: z.coerce.number().int().min(1).optional(),
  })
  .strict();

export type UpdateStaffStatusInput = z.infer<typeof updateStaffStatusSchema>;

export const deleteStaffSchema = z
  .object({
    reason: z.string().trim().min(2).max(300).optional(),
  })
  .strict();

export const reorderStaffSchema = z
  .object({
    items: z
      .array(
        z.object({
          membershipId: z.string().uuid(),
          displayOrder: z.coerce.number().int().min(0).max(100_000),
        }),
      )
      .min(1)
      .max(200),
  })
  .strict();

export type ReorderStaffInput = z.infer<typeof reorderStaffSchema>;

export const updateStaffPermissionsSchema = z
  .object({
    roleCodes: z.array(z.string().trim().min(1).max(64)).min(1, 'At least one role is required').max(10).optional(),
    overrides: z
      .array(
        z.object({
          permissionCode: z.string().trim().min(1).max(120),
          effect: z.enum(['GRANT', 'DENY', 'RESET']),
          reason: z.string().trim().max(300).optional(),
        }),
      )
      .max(300)
      .default([]),
    reason: z.string().trim().max(300).optional(),
    expectedPermissionsVersion: z.coerce.number().int().min(1).optional(),
  })
  .strict();

export type UpdateStaffPermissionsInput = z.infer<typeof updateStaffPermissionsSchema>;
