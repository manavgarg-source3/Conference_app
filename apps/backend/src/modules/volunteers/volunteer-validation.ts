import { z } from 'zod';

const text = (max: number) => z.string().trim().max(max).nullable().optional();
const datetime = z.iso.datetime({ offset: true });

export const volunteerStatuses = ['INVITED', 'ACTIVE', 'INACTIVE', 'SUSPENDED'] as const;
export const volunteerTeamRoles = ['MEMBER', 'COORDINATOR', 'LEAD'] as const;
export const volunteerDutyPriorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;
export const volunteerShiftStatuses = ['DRAFT', 'OPEN', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export const volunteerAssignmentStatuses = ['ASSIGNED', 'CONFIRMED', 'DECLINED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'] as const;
export const volunteerShiftAttendanceStatuses = ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] as const;

export const createVolunteerProfileSchema = z.object({
  membershipId: z.uuid(),
  status: z.enum(volunteerStatuses).default('ACTIVE'),
  skills: z.array(z.string().trim().max(100)).max(50).default([]),
  languages: z.array(z.string().trim().max(50)).max(20).default([]),
  preferredDutyAreas: z.array(z.string().trim().max(100)).max(50).default([]),
  availabilityNotes: text(2000),
  emergencyContactName: z.string().trim().max(200).nullable().optional(),
  emergencyContactPhone: z.string().trim().max(40).nullable().optional(),
  adminNotes: text(4000),
});

export const updateVolunteerProfileSchema = z.object({
  status: z.enum(volunteerStatuses).optional(),
  skills: z.array(z.string().trim().max(100)).max(50).optional(),
  languages: z.array(z.string().trim().max(50)).max(20).optional(),
  preferredDutyAreas: z.array(z.string().trim().max(100)).max(50).optional(),
  availabilityNotes: text(2000),
  emergencyContactName: z.string().trim().max(200).nullable().optional(),
  emergencyContactPhone: z.string().trim().max(40).nullable().optional(),
  adminNotes: text(4000),
});

export const createVolunteerTeamSchema = z.object({
  name: z.string().trim().min(1).max(200),
  code: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/),
  description: text(2000),
  coordinatorMembershipId: z.uuid().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const updateVolunteerTeamSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  code: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/).optional(),
  description: text(2000),
  coordinatorMembershipId: z.uuid().nullable().optional(),
  isActive: z.boolean().optional(),
});

export const addTeamMemberSchema = z.object({
  volunteerProfileId: z.uuid(),
  role: z.enum(volunteerTeamRoles).default('MEMBER'),
  notes: text(1000),
});

export const createVolunteerDutySchema = z.object({
  name: z.string().trim().min(1).max(200),
  code: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/),
  description: text(2000),
  teamId: z.uuid().nullable().optional(),
  venueId: z.uuid().nullable().optional(),
  roomId: z.uuid().nullable().optional(),
  requiredSkills: z.array(z.string().trim().max(100)).max(20).default([]),
  requiredVolunteerCount: z.number().int().min(1).max(100).default(1),
  priority: z.enum(volunteerDutyPriorities).default('NORMAL'),
  isActive: z.boolean().default(true),
});

export const updateVolunteerDutySchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  code: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/).optional(),
  description: text(2000),
  teamId: z.uuid().nullable().optional(),
  venueId: z.uuid().nullable().optional(),
  roomId: z.uuid().nullable().optional(),
  requiredSkills: z.array(z.string().trim().max(100)).max(20).optional(),
  requiredVolunteerCount: z.number().int().min(1).max(100).optional(),
  priority: z.enum(volunteerDutyPriorities).optional(),
  isActive: z.boolean().optional(),
});

export const createVolunteerShiftSchema = z.object({
  dutyId: z.uuid(),
  venueId: z.uuid().nullable().optional(),
  roomId: z.uuid().nullable().optional(),
  locationDetails: text(1000),
  startTime: datetime,
  endTime: datetime,
  timezone: z.string().trim().min(1).max(64).default('UTC'),
  requiredVolunteerCount: z.number().int().min(1).max(100).default(1),
  status: z.enum(volunteerShiftStatuses).default('SCHEDULED'),
  notes: text(2000),
}).refine((v) => new Date(v.endTime) > new Date(v.startTime), {
  path: ['endTime'],
  message: 'End time must follow start time',
});

export const updateVolunteerShiftSchema = z.object({
  dutyId: z.uuid().optional(),
  venueId: z.uuid().nullable().optional(),
  roomId: z.uuid().nullable().optional(),
  locationDetails: text(1000),
  startTime: datetime.optional(),
  endTime: datetime.optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  requiredVolunteerCount: z.number().int().min(1).max(100).optional(),
  status: z.enum(volunteerShiftStatuses).optional(),
  notes: text(2000),
}).refine((v) => {
  if (v.startTime && v.endTime) return new Date(v.endTime) > new Date(v.startTime);
  return true;
}, {
  path: ['endTime'],
  message: 'End time must follow start time',
});

export const createShiftAssignmentSchema = z.object({
  volunteerProfileId: z.uuid(),
  notes: text(1000),
  overrideCapacity: z.boolean().default(false),
  overrideReason: text(500),
}).refine((v) => {
  if (v.overrideCapacity) {
    return typeof v.overrideReason === 'string' && v.overrideReason.trim().length > 0;
  }
  return true;
}, {
  path: ['overrideReason'],
  message: 'An override reason is required when overriding staffing capacity.',
});

export const volunteerResponseSchema = z.object({
  status: z.enum(['CONFIRMED', 'DECLINED']),
  reason: z.string().trim().max(1000).nullable().optional(),
});

export const shiftAttendanceCheckInSchema = z.object({
  checkInMethod: z.enum(['MANUAL', 'QR_SCAN']).default('MANUAL'),
  notes: text(1000),
});

export const shiftAttendanceCorrectionSchema = z.object({
  status: z.enum(volunteerShiftAttendanceStatuses),
  correctionReason: z.string().trim().min(1).max(1000),
  notes: text(1000),
});

export const volunteerQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.string().max(32).optional(),
  teamId: z.uuid().optional(),
  dutyId: z.uuid().optional(),
  venueId: z.uuid().optional(),
  date: z.iso.date().optional(),
  startDate: datetime.optional(),
  endDate: datetime.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  isActive: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
});

export type CreateVolunteerProfileInput = z.infer<typeof createVolunteerProfileSchema>;
export type UpdateVolunteerProfileInput = z.infer<typeof updateVolunteerProfileSchema>;
export type CreateVolunteerTeamInput = z.infer<typeof createVolunteerTeamSchema>;
export type UpdateVolunteerTeamInput = z.infer<typeof updateVolunteerTeamSchema>;
export type AddTeamMemberInput = z.infer<typeof addTeamMemberSchema>;
export type CreateVolunteerDutyInput = z.infer<typeof createVolunteerDutySchema>;
export type UpdateVolunteerDutyInput = z.infer<typeof updateVolunteerDutySchema>;
export type CreateVolunteerShiftInput = z.infer<typeof createVolunteerShiftSchema>;
export type UpdateVolunteerShiftInput = z.infer<typeof updateVolunteerShiftSchema>;
export type CreateShiftAssignmentInput = z.infer<typeof createShiftAssignmentSchema>;
export type VolunteerResponseInput = z.infer<typeof volunteerResponseSchema>;
export type ShiftAttendanceCorrectionInput = z.infer<typeof shiftAttendanceCorrectionSchema>;
export type VolunteerQuery = z.infer<typeof volunteerQuerySchema>;

