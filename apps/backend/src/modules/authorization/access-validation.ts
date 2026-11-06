import { z } from 'zod';

export const listAccessUsersQuerySchema = z.object({
  q: z.string().trim().optional(),
  role: z.string().trim().optional(),
  status: z.enum(['ACTIVE', 'PENDING', 'SUSPENDED', 'CANCELLED']).optional(),
  sortBy: z.enum(['name', 'email', 'joinedAt', 'createdAt']).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('asc').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const listRolesQuerySchema = z.object({
  q: z.string().trim().optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  isSystemRole: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Role code must be at least 2 characters')
    .max(50, 'Role code must not exceed 50 characters'),
  name: z
    .string()
    .trim()
    .min(2, 'Role name must be at least 2 characters')
    .max(100, 'Role name must not exceed 100 characters'),
  description: z
    .string()
    .trim()
    .max(255, 'Role description must not exceed 255 characters')
    .optional()
    .nullable(),
});

export const updateRoleSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Role name must be at least 2 characters')
      .max(100, 'Role name must not exceed 100 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(255, 'Role description must not exceed 255 characters')
      .optional()
      .nullable(),
  })
  .refine((data) => data.name !== undefined || data.description !== undefined, {
    message: 'At least one field (name or description) must be provided for update',
  });

export const updateRoleStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().trim().max(300).optional(),
});

export const listPermissionsQuerySchema = z.object({
  module: z.string().trim().optional(),
  q: z.string().trim().optional(),
});

export const updateRolePermissionsSchema = z.object({
  permissionCodes: z.array(z.string().trim().min(1).max(120)),
  reason: z.string().trim().max(300).optional(),
});

export const updateRolesSchema = z
  .object({
    roleIds: z.array(z.string().uuid()).optional(),
    roleCodes: z.array(z.string().trim()).optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .refine((data) => data.roleIds !== undefined || data.roleCodes !== undefined, {
    message: 'Either roleIds or roleCodes must be provided',
  });

export const permissionOverrideItemSchema = z.object({
  permissionCode: z.string().trim().min(1).max(120),
  effect: z.enum(['GRANT', 'DENY', 'RESET']),
  reason: z.string().trim().max(300).optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export const updatePermissionOverridesSchema = z.object({
  overrides: z.array(permissionOverrideItemSchema).min(1),
});

export const permissionPreviewSchema = z.object({
  roleIds: z.array(z.string().uuid()).optional(),
  overrides: z.array(permissionOverrideItemSchema).optional(),
});

export type ListAccessUsersQuery = z.infer<typeof listAccessUsersQuerySchema>;
export type ListRolesQuery = z.infer<typeof listRolesQuerySchema>;
export type ListPermissionsQuery = z.infer<typeof listPermissionsQuerySchema>;
export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type UpdateRoleStatusInput = z.infer<typeof updateRoleStatusSchema>;
export type UpdateRolePermissionsInput = z.infer<typeof updateRolePermissionsSchema>;
export type UpdateRolesInput = z.infer<typeof updateRolesSchema>;
export type PermissionOverrideItem = z.infer<typeof permissionOverrideItemSchema>;
export type UpdatePermissionOverridesInput = z.infer<typeof updatePermissionOverridesSchema>;
export type PermissionPreviewInput = z.infer<typeof permissionPreviewSchema>;
