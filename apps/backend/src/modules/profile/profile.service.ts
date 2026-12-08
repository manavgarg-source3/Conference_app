import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { resolveAuthorizationContext } from '../authorization/authorization.service.js';
import { hashPassword, verifyPassword } from '../auth/password.service.js';
import { SessionService } from '../auth/session.service.js';
import type { UpdateProfileInput, UploadPhotoInput, ChangePasswordInput } from './profile-validation.js';
import { MAX_PHOTO_BYTES, removeStoredProfilePhoto, storeProfilePhoto } from './profile-photo-storage.js';

export class ProfileService {
  constructor(
    private readonly client: PrismaClient,
    private readonly sessions = new SessionService(client),
  ) {}

  /**
   * Calculate profile completion percentage
   */
  private calculateCompletion(
    user: { name: string; phone?: string | null; avatarUrl?: string | null },
    participantProfile?: {
      affiliation?: string | null;
      designation?: string | null;
      country?: string | null;
      additionalProfileData?: any;
    } | null
  ): number {
    let score = 0;
    if (user.name && user.name.trim().length > 0) score += 20;
    if (user.phone && user.phone.trim().length > 0) score += 15;
    if (user.avatarUrl && user.avatarUrl.trim().length > 0) score += 15;

    if (participantProfile) {
      if (participantProfile.affiliation && participantProfile.affiliation.trim().length > 0) score += 20;
      if (participantProfile.designation && participantProfile.designation.trim().length > 0) score += 15;
      if (participantProfile.country && participantProfile.country.trim().length > 0) score += 15;
    }

    return Math.min(100, score);
  }

  /**
   * Get authenticated participant profile and conference memberships
   */
  async getProfile(userId: string, currentSessionId?: string, conferenceEditionId?: string) {
    const user = await this.client.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        avatarUrl: true,
        preferences: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
        updatedAt: true,
        memberships: {
          where: { status: 'ACTIVE' },
          orderBy: { createdAt: 'asc' },
          include: {
            conferenceEdition: {
              select: {
                id: true,
                name: true,
                editionCode: true,
                startDate: true,
                endDate: true,
                status: true,
                timezone: true,
              },
            },
            participantProfile: true,
            membershipRoles: {
              include: {
                conferenceRole: {
                  select: { code: true, name: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Authentication is required', 401, 'AUTHENTICATION_FAILED');
    }

    const memberships = await Promise.all(
      user.memberships.map(async (m) => {
        let permissionCodes: readonly string[] = [];
        try {
          if (currentSessionId) {
            const authCtx = await resolveAuthorizationContext(
              this.client,
              { userId, sessionId: currentSessionId },
              m.conferenceEdition.id
            );
            permissionCodes = authCtx.permissionCodes;
          }
        } catch {
          permissionCodes = [];
        }

        const completion = this.calculateCompletion(user, m.participantProfile);

        return {
          id: m.id,
          conferenceEditionId: m.conferenceEdition.id,
          registrationId: m.registrationId,
          membershipType: m.membershipType,
          status: m.status,
          conference: m.conferenceEdition,
          roles: m.membershipRoles.map((r) => ({
            code: r.conferenceRole.code,
            name: r.conferenceRole.name,
          })),
          permissionCodes,
          participantProfile: m.participantProfile
            ? {
                affiliation: m.participantProfile.affiliation,
                designation: m.participantProfile.designation,
                department: m.participantProfile.department,
                country: m.participantProfile.country,
                participantCategory: m.participantProfile.participantCategory,
                additionalProfileData: m.participantProfile.additionalProfileData,
              }
            : null,
          completionPercentage: completion,
        };
      })
    );

    let activeMembership = null;
    if (conferenceEditionId) {
      activeMembership = memberships.find((m) => m.conferenceEditionId === conferenceEditionId) || null;
    } else if (memberships.length > 0) {
      activeMembership = memberships[0];
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        preferences: user.preferences ?? { theme: 'system', language: 'en' },
        status: user.status,
        emailVerified: user.emailVerifiedAt !== null,
        createdAt: user.createdAt,
      },
      memberships,
      activeMembership,
    };
  }

  /**
   * Update participant-editable profile fields
   */
  async updateProfile(userId: string, input: UpdateProfileInput, currentSessionId?: string) {
    const user = await this.client.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true, preferences: true },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Authentication is required', 401, 'AUTHENTICATION_FAILED');
    }

    const hasConfUpdates =
      input.affiliation !== undefined || input.designation !== undefined || input.department !== undefined ||
      input.country !== undefined || input.city !== undefined || input.bio !== undefined ||
      input.notificationPreferences !== undefined || input.privacyPreferences !== undefined;
    let membership: Prisma.ConferenceMembershipGetPayload<{ include: { participantProfile: true } }> | null = null;
    if (hasConfUpdates) {
      if (!input.conferenceEditionId) {
        throw new AppError('conferenceEditionId is required for conference-specific profile updates', 400, 'CONFERENCE_EDITION_REQUIRED');
      }
      membership = await this.client.conferenceMembership.findFirst({
        where: { userId, conferenceEditionId: input.conferenceEditionId, status: 'ACTIVE' },
        include: { participantProfile: true },
      });
      if (!membership) {
        throw new AppError('Active conference membership not found for profile update', 404, 'MEMBERSHIP_NOT_FOUND');
      }
    }

    // 1. Update Global User Fields
    const userUpdates: Prisma.UserUpdateInput = {};
    if (input.name !== undefined) userUpdates.name = input.name;
    if (input.phone !== undefined) userUpdates.phone = input.phone;
    if (input.preferences !== undefined) {
      const existingPrefs = (user.preferences as Record<string, any>) || {};
      userUpdates.preferences = {
        ...existingPrefs,
        ...input.preferences,
      };
    }

    if (Object.keys(userUpdates).length > 0) {
      await this.client.user.update({
        where: { id: userId },
        data: userUpdates,
      });
    }

    // 2. Update Conference-Specific Fields for the validated membership only.
    if (hasConfUpdates) {
      if (!membership) throw new AppError('Active conference membership not found for profile update', 404, 'MEMBERSHIP_NOT_FOUND');

      // Merge additionalProfileData JSON safely
      const existingData =
        (membership.participantProfile?.additionalProfileData as Record<string, any>) || {};
      const updatedAdditionalData = {
        ...existingData,
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.bio !== undefined ? { bio: input.bio } : {}),
        ...(input.notificationPreferences !== undefined
          ? {
              notificationPreferences: {
                ...(existingData.notificationPreferences || {}),
                ...input.notificationPreferences,
              },
            }
          : {}),
        ...(input.privacyPreferences !== undefined
          ? {
              privacyPreferences: {
                ...(existingData.privacyPreferences || {}),
                ...input.privacyPreferences,
              },
            }
          : {}),
      };

      if (membership.participantProfile) {
        await this.client.participantProfile.update({
          where: { id: membership.participantProfile.id },
          data: {
            ...(input.affiliation !== undefined ? { affiliation: input.affiliation } : {}),
            ...(input.designation !== undefined ? { designation: input.designation } : {}),
            ...(input.department !== undefined ? { department: input.department } : {}),
            ...(input.country !== undefined ? { country: input.country } : {}),
            additionalProfileData: updatedAdditionalData,
          },
        });
      } else {
        await this.client.participantProfile.create({
          data: {
            membershipId: membership.id,
            affiliation: input.affiliation ?? null,
            designation: input.designation ?? null,
            department: input.department ?? null,
            country: input.country ?? null,
            participantCategory: 'GENERAL',
            additionalProfileData: updatedAdditionalData,
          },
        });
      }
    }

    return this.getProfile(userId, currentSessionId, input.conferenceEditionId);
  }

  /**
   * Upload / update profile photo with magic-byte MIME validation
   */
  async updatePhoto(userId: string, input: UploadPhotoInput) {
    const user = await this.client.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Authentication is required', 401, 'AUTHENTICATION_FAILED');
    }

    let finalAvatarUrl: string;
    let storedNewPhoto = false;

    if (input.photoUrl) {
      finalAvatarUrl = input.photoUrl;
    } else if (input.photoBase64) {
      // Clean base64 string
      const clean = input.photoBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
      if (clean.length > Math.ceil(MAX_PHOTO_BYTES / 3) * 4 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(clean)) {
        throw new AppError('Invalid or oversized image data', 400, 'INVALID_IMAGE');
      }
      const buffer = Buffer.from(clean, 'base64');

      // Max size: 2MB
      if (buffer.length > 2 * 1024 * 1024) {
        throw new AppError('Photo file size exceeds 2MB limit', 400, 'FILE_TOO_LARGE');
      }

      if (buffer.length < 4) {
        throw new AppError('Invalid image data', 400, 'INVALID_IMAGE');
      }

      // Magic byte validation
      const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      const isPng =
        buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
      const isWebp =
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP';

      if (!isJpeg && !isPng && !isWebp) {
        throw new AppError(
          'Unsupported image format. Only JPEG, PNG, and WebP are allowed.',
          400,
          'INVALID_IMAGE_FORMAT'
        );
      }

      const mime = isJpeg ? 'image/jpeg' : isPng ? 'image/png' : 'image/webp';
      if (input.mimeType && input.mimeType !== mime) {
        throw new AppError('Declared image type does not match image data', 400, 'INVALID_IMAGE_FORMAT');
      }
      const extension = isJpeg ? 'jpg' : isPng ? 'png' : 'webp';
      finalAvatarUrl = await storeProfilePhoto(buffer, extension);
      storedNewPhoto = true;
    } else {
      throw new AppError('No photo provided', 400, 'VALIDATION_ERROR');
    }

    try {
      const previous = await this.client.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
      await this.client.user.update({ where: { id: userId }, data: { avatarUrl: finalAvatarUrl } });
      if (previous?.avatarUrl && previous.avatarUrl !== finalAvatarUrl) await removeStoredProfilePhoto(previous.avatarUrl);
    } catch (error) {
      if (storedNewPhoto) await removeStoredProfilePhoto(finalAvatarUrl);
      throw error;
    }

    return {
      avatarUrl: finalAvatarUrl,
      message: 'Profile photo updated successfully',
    };
  }

  /**
   * Remove profile photo
   */
  async removePhoto(userId: string) {
    const user = await this.client.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Authentication is required', 401, 'AUTHENTICATION_FAILED');
    }

    const previous = await this.client.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
    await this.client.user.update({
      where: { id: userId },
      data: { avatarUrl: null },
    });
    if (previous?.avatarUrl) await removeStoredProfilePhoto(previous.avatarUrl);

    return { message: 'Profile photo removed' };
  }

  /**
   * Change password securely with re-authentication and session revocation
   */
  async changePassword(userId: string, currentSessionId: string, input: ChangePasswordInput) {
    const user = await this.client.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true, passwordHash: true },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Authentication is required', 401, 'AUTHENTICATION_FAILED');
    }

    const matches = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError('Current password does not match', 400, 'INVALID_CURRENT_PASSWORD');
    }

    const newHash = await hashPassword(input.newPassword);

    await this.client.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    // Revoke all other active sessions for account protection across devices
    await this.client.userSession.updateMany({
      where: {
        userId,
        id: { not: currentSessionId },
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return { message: 'Password changed successfully' };
  }
}
