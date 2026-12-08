import type { Prisma, PrismaClient, NotificationCategory, NotificationPriority } from '../../generated/prisma/client.js';
import type { TargetCriteria, AudiencePreviewResult } from './notification.types.js';

export interface ResolvedRecipient {
  membershipId: string;
  userId: string;
  registrationId: string;
  name: string;
  email: string;
  category: string | null;
  roles: string[];
  deviceTokenCount: number;
}

export class AudienceResolverService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Authoritatively resolves eligible recipients for a campaign in a conference edition.
   */
  async resolveRecipients(
    editionId: string,
    criteria: TargetCriteria,
    category: NotificationCategory = 'GENERAL',
    priority: NotificationPriority = 'NORMAL'
  ): Promise<{
    eligible: ResolvedRecipient[];
    excludedBreakdown: {
      optedOut: number;
      inactiveMembership: number;
      manuallyExcluded: number;
      other: number;
    };
  }> {
    const baseWhere: Prisma.ConferenceMembershipWhereInput = {
      conferenceEditionId: editionId,
    };

    // Filter by targetType
    switch (criteria.targetType) {
      case 'SPECIFIC_MEMBERS':
        if (criteria.membershipIds && criteria.membershipIds.length > 0) {
          baseWhere.id = { in: criteria.membershipIds };
        }
        break;

      case 'REGISTRATION_IDS':
        if (criteria.registrationIds && criteria.registrationIds.length > 0) {
          baseWhere.registrationId = { in: criteria.registrationIds };
        }
        break;

      case 'ROLES':
        if (criteria.roles && criteria.roles.length > 0) {
          baseWhere.membershipRoles = {
            some: {
              conferenceRole: {
                code: { in: criteria.roles },
              },
            },
          };
        }
        break;

      case 'TRACKS':
        if (criteria.trackIds && criteria.trackIds.length > 0) {
          baseWhere.OR = [
            {
              trackChairAssignments: {
                some: { trackId: { in: criteria.trackIds } },
              },
            },
            {
              speakerProfile: {
                sessionSpeakers: {
                  some: {
                    session: { trackId: { in: criteria.trackIds } },
                  },
                },
              },
            },
          ];
        }
        break;

      case 'SESSIONS':
        if (criteria.sessionIds && criteria.sessionIds.length > 0) {
          baseWhere.OR = [
            {
              sessionBookmarks: {
                some: { sessionId: { in: criteria.sessionIds } },
              },
            },
            {
              speakerProfile: {
                sessionSpeakers: {
                  some: { sessionId: { in: criteria.sessionIds } },
                },
              },
            },
          ];
        }
        break;

      case 'PARTICIPANT_CATEGORIES':
        if (criteria.participantCategories && criteria.participantCategories.length > 0) {
          baseWhere.participantProfile = {
            participantCategory: { in: criteria.participantCategories },
          };
        }
        break;

      case 'ALL':
      default:
        // All members in edition
        break;
    }

    // Optional attendance filter
    if (criteria.attendanceStatus && criteria.attendanceStatus.length > 0) {
      baseWhere.eventAttendances = {
        some: {
          status: { in: criteria.attendanceStatus },
        },
      };
    }

    // Fetch candidate memberships
    const candidateMemberships = await this.prisma.conferenceMembership.findMany({
      where: baseWhere,
      select: {
        id: true,
        userId: true,
        registrationId: true,
        status: true,
        participantProfile: {
          select: {
            participantCategory: true,
          },
        },
        membershipRoles: {
          select: {
            conferenceRole: {
              select: {
                code: true,
                name: true,
              },
            },
          },
        },
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            preferences: true,
            deviceTokens: {
              where: { isActive: true },
              select: { id: true },
            },
          },
        },
      },
    });

    const manualExclusions = new Set(criteria.excludeMembershipIds ?? []);
    const excludeOptedOut = criteria.excludeOptedOut !== false;

    let optedOutCount = 0;
    let inactiveCount = 0;
    let manuallyExcludedCount = 0;
    const eligible: ResolvedRecipient[] = [];

    for (const membership of candidateMemberships) {
      // 1. Manual exclusion check
      if (manualExclusions.has(membership.id)) {
        manuallyExcludedCount++;
        continue;
      }

      // 2. Inactive check (Cancelled or suspended memberships are excluded)
      if (membership.status === 'CANCELLED' || (membership.status as string) === 'SUSPENDED') {
        inactiveCount++;
        continue;
      }

      // 3. User opt-out check
      if (excludeOptedOut && this.isUserOptedOut(membership.user.preferences, category, priority)) {
        optedOutCount++;
        continue;
      }

      eligible.push({
        membershipId: membership.id,
        userId: membership.userId,
        registrationId: membership.registrationId,
        name: membership.user.name,
        email: membership.user.email,
        category: membership.participantProfile?.participantCategory ?? null,
        roles: membership.membershipRoles.map((r) => r.conferenceRole.code),
        deviceTokenCount: membership.user.deviceTokens.length,
      });
    }

    return {
      eligible,
      excludedBreakdown: {
        optedOut: optedOutCount,
        inactiveMembership: inactiveCount,
        manuallyExcluded: manuallyExcludedCount,
        other: 0,
      },
    };
  }

  /**
   * Computes an authoritative preview of target audience without exposing sensitive data.
   */
  async previewAudience(
    editionId: string,
    criteria: TargetCriteria,
    sampleLimit = 10,
    category: NotificationCategory = 'GENERAL',
    priority: NotificationPriority = 'NORMAL'
  ): Promise<AudiencePreviewResult> {
    const { eligible, excludedBreakdown } = await this.resolveRecipients(
      editionId,
      criteria,
      category,
      priority
    );

    const totalActiveDevices = eligible.reduce((acc, cur) => acc + cur.deviceTokenCount, 0);
    const totalExcluded =
      excludedBreakdown.optedOut +
      excludedBreakdown.inactiveMembership +
      excludedBreakdown.manuallyExcluded +
      excludedBreakdown.other;

    const sample = eligible.slice(0, Math.min(sampleLimit, 50)).map((recipient) => ({
      membershipId: recipient.membershipId,
      userId: recipient.userId,
      registrationId: recipient.registrationId,
      name: recipient.name,
      email: this.maskEmail(recipient.email),
      category: recipient.category,
      roles: recipient.roles,
      activeDeviceCount: recipient.deviceTokenCount,
    }));

    return {
      conferenceEditionId: editionId,
      estimatedEligible: eligible.length,
      estimatedActiveDevices: totalActiveDevices,
      estimatedExcluded: totalExcluded,
      exclusionBreakdown: excludedBreakdown,
      sampleRecipients: sample,
    };
  }

  /**
   * Helper to check whether user preferences opt-out of notification category.
   */
  private isUserOptedOut(
    preferencesJson: Prisma.JsonValue | null,
    category: NotificationCategory,
    priority: NotificationPriority
  ): boolean {
    if (!preferencesJson || typeof preferencesJson !== 'object' || Array.isArray(preferencesJson)) {
      return false;
    }

    const prefs = preferencesJson as Record<string, any>;
    const notificationPrefs = prefs.notificationPreferences;
    if (!notificationPrefs || typeof notificationPrefs !== 'object') {
      return false;
    }

    // Emergency and Urgent broadcasts always bypass ordinary preferences
    if (category === 'EMERGENCY' || priority === 'URGENT') {
      return false;
    }

    // General push toggle check
    if (notificationPrefs.pushEnabled === false) {
      return true;
    }

    switch (category) {
      case 'IMPORTANT_ANNOUNCEMENT':
        return notificationPrefs.announcements === false;

      case 'PROGRAMME_SCHEDULE':
        return notificationPrefs.scheduleUpdates === false;

      case 'SESSION_REMINDER':
        return notificationPrefs.reminders === false;

      case 'TRANSPORT':
        return notificationPrefs.transportUpdates === false;

      case 'HELPDESK':
        return notificationPrefs.supportUpdates === false;

      case 'GENERAL':
      case 'CUSTOM':
      case 'REGISTRATION':
      case 'PAYMENT':
      case 'VENUE':
      case 'CERTIFICATE':
      case 'SECURITY_ACCOUNT':
      default:
        return false;
    }
  }

  /**
   * Mask email address for privacy in audience preview.
   * e.g. "john.doe@example.com" -> "j***e@example.com"
   */
  private maskEmail(email: string): string {
    const parts = email.split('@');
    if (parts.length !== 2) return '***';
    const name = parts[0] ?? '';
    const domain = parts[1] ?? '';
    if (name.length <= 2) {
      return `${name[0] ?? ''}*@${domain}`;
    }
    return `${name[0] ?? ''}***${name[name.length - 1] ?? ''}@${domain}`;
  }
}
