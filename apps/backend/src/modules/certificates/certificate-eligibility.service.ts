import type {
  CertificateRecipientType,
  Prisma,
  PrismaClient,
} from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  assertPermissions,
  type AuthorizationContext,
} from '../authorization/authorization.service.js';
import {
  CertificateTypesService,
  type EligibilityPolicyConfig,
  type EligibilityRuleConfig,
} from './certificate-types.service.js';
import { buildPublicVerificationUrl } from './certificate-verification.service.js';
import type {
  ParsedCreateSelectionSnapshot,
  ParsedSearchRecipientsQuery,
} from './certificate-validation.js';

export type EligibilityOutcome = 'ELIGIBLE' | 'INELIGIBLE' | 'NEEDS_REVIEW';
export type DuplicateOutcome =
  | 'NEW_ISSUANCE'
  | 'ALREADY_ISSUED'
  | 'PENDING_IN_BATCH';

export interface DiscoveredRecipientRecord {
  recipientKey: string;
  recipientType: CertificateRecipientType;
  recipientEntityId: string;
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  registrationId: string;
  accountStatus: string;
  membershipStatus: string;
  categoryOrRole: string | null;
  organization: string | null;
  eligibility: {
    status: EligibilityOutcome;
    reasons: string[];
    evaluatedAt: string;
    sourceRefs: Record<string, unknown>;
  };
  duplicateStatus: {
    outcome: DuplicateOutcome;
    existingCertificateId: string | null;
    existingCertificateNumber: string | null;
    canReissue: boolean;
  };
  missingRequiredData: string[];
  resolvedFieldData: {
    sessionName: string | null;
    speakerRole: string | null;
    volunteerRole: string | null;
  };
}

export interface SearchRecipientsInput {
  certificateTypeId: string;
  recipientType?: CertificateRecipientType;
  q?: string;
  category?: string;
  eligibilityStatus?: EligibilityOutcome;
  page: number;
  limit: number;
  sortBy: 'name' | 'email' | 'registrationId' | 'recipientType';
  sortOrder: 'asc' | 'desc';
}

export function buildRecipientKey(
  type: CertificateRecipientType,
  entityId: string
): string {
  return `${type}:${entityId}`;
}

export function parseRecipientKey(key: string): {
  recipientType: CertificateRecipientType;
  recipientEntityId: string;
} | null {
  const idx = key.indexOf(':');
  if (idx <= 0) return null;
  const recipientType = key.slice(0, idx) as CertificateRecipientType;
  const recipientEntityId = key.slice(idx + 1);
  if (
    !['PARTICIPANT', 'SPEAKER', 'VOLUNTEER', 'SESSION_CHAIR', 'ORGANIZER'].includes(
      recipientType
    ) ||
    !/^[0-9a-f-]{36}$/i.test(recipientEntityId)
  ) {
    return null;
  }
  return { recipientType, recipientEntityId };
}

function formatSpeakerRoleLabel(role: string, isModerator: boolean): string {
  if (isModerator) return 'Session Chair / Moderator';
  switch (role) {
    case 'KEYNOTE_SPEAKER':
      return 'Keynote Speaker';
    case 'PRESENTER':
      return 'Presenter';
    case 'PANELIST':
      return 'Panelist';
    case 'MODERATOR':
      return 'Moderator';
    case 'CO_SPEAKER':
      return 'Co-Speaker';
    default:
      return 'Speaker';
  }
}

export class CertificateEligibilityService {
  private readonly typesService: CertificateTypesService;

  constructor(private readonly prisma: PrismaClient) {
    this.typesService = new CertificateTypesService(prisma);
  }

  async loadEditionCandidatePool(
    conferenceEditionId: string,
    certificateTypeId: string,
    filterRecipientType?: CertificateRecipientType
  ): Promise<{
    certificateType: Awaited<ReturnType<PrismaClient['certificateTypeConfig']['findFirstOrThrow']>>;
    candidates: DiscoveredRecipientRecord[];
  }> {
    const certType = await this.prisma.certificateTypeConfig.findFirst({
      where: { id: certificateTypeId, conferenceEditionId },
    });
    if (!certType) {
      throw new AppError('Certificate type not found in this conference edition.', 404, 'CERTIFICATE_TYPE_NOT_FOUND');
    }

    const targetTypes: CertificateRecipientType[] = filterRecipientType
      ? certType.applicableRecipientTypes.includes(filterRecipientType)
        ? [filterRecipientType]
        : []
      : certType.applicableRecipientTypes;

    if (targetTypes.length === 0) {
      return { certificateType: certType, candidates: [] };
    }

    const policy = (certType.eligibilityPolicy as unknown as EligibilityPolicyConfig) ?? {
      mode: 'ALL',
      rules: [{ type: 'ACTIVE_MEMBERSHIP' }],
    };

    const [publishedSessionsCount, memberships] = await Promise.all([
      this.prisma.session.count({
        where: { conferenceEditionId, status: 'PUBLISHED' },
      }),
      this.prisma.conferenceMembership.findMany({
        where: { conferenceEditionId },
        include: {
          user: {
            select: { id: true, name: true, email: true, status: true },
          },
          participantProfile: {
            include: { category: { select: { name: true } } },
          },
          speakerProfile: {
            include: {
              sessionSpeakers: {
                include: {
                  session: { select: { id: true, title: true, status: true } },
                },
              },
            },
          },
          volunteerProfile: {
            include: {
              teamMemberships: {
                include: { team: { select: { name: true } } },
              },
              shiftAssignments: { select: { id: true, status: true } },
              shiftAttendances: { select: { id: true, status: true } },
            },
          },
          trackChairAssignments: {
            include: { track: { select: { name: true } } },
          },
          membershipRoles: {
            include: {
              conferenceRole: { select: { code: true, name: true, isActive: true } },
            },
          },
          eventAttendances: {
            select: { id: true, status: true, checkInAt: true },
          },
          sessionAttendances: {
            select: { id: true, status: true, sessionId: true },
          },
        },
        orderBy: [{ createdAt: 'asc' }],
      }),
    ]);

    const membershipIds = memberships.map((m) => m.id);
    const [existingCerts, pendingItems] = await Promise.all([
      membershipIds.length > 0
        ? this.prisma.certificate.findMany({
            where: {
              conferenceEditionId,
              certificateTypeId,
              membershipId: { in: membershipIds },
              status: 'ISSUED',
              isActiveForScope: true,
            },
            select: {
              id: true,
              certificateNumber: true,
              membershipId: true,
            },
          })
        : Promise.resolve([]),
      membershipIds.length > 0
        ? this.prisma.certificateBatchItem.findMany({
            where: {
              conferenceEditionId,
              membershipId: { in: membershipIds },
              status: { in: ['PENDING', 'PROCESSING'] },
              batch: { certificateTypeId },
            },
            select: { membershipId: true },
          })
        : Promise.resolve([]),
    ]);

    const activeCertByMember = new Map(existingCerts.map((c) => [c.membershipId, c]));
    const pendingSet = new Set(pendingItems.map((p) => p.membershipId));

    const evaluatedAt = new Date().toISOString();
    const candidates: DiscoveredRecipientRecord[] = [];

    for (const m of memberships) {
      const roleCodes = m.membershipRoles
        .filter((mr) => mr.conferenceRole.isActive)
        .map((mr) => mr.conferenceRole.code);

      const dupCert = activeCertByMember.get(m.id);
      const isPending = pendingSet.has(m.id);
      const duplicateStatus: DiscoveredRecipientRecord['duplicateStatus'] = certType.allowMultipleIssuances
        ? {
            outcome: isPending ? 'PENDING_IN_BATCH' : 'NEW_ISSUANCE',
            existingCertificateId: dupCert?.id ?? null,
            existingCertificateNumber: dupCert?.certificateNumber ?? null,
            canReissue: certType.allowReissue,
          }
        : dupCert
          ? {
              outcome: 'ALREADY_ISSUED',
              existingCertificateId: dupCert.id,
              existingCertificateNumber: dupCert.certificateNumber,
              canReissue: certType.allowReissue,
            }
          : isPending
            ? {
                outcome: 'PENDING_IN_BATCH',
                existingCertificateId: null,
                existingCertificateNumber: null,
                canReissue: false,
              }
            : {
                outcome: 'NEW_ISSUANCE',
                existingCertificateId: null,
                existingCertificateNumber: null,
                canReissue: false,
              };

      const buildEligibility = (
        type: CertificateRecipientType,
        hasEntityRecord: boolean,
        missingEntityReason: string
      ): DiscoveredRecipientRecord['eligibility'] => {
        if (!hasEntityRecord) {
          return {
            status: 'INELIGIBLE',
            reasons: [missingEntityReason],
            evaluatedAt,
            sourceRefs: { membershipId: m.id },
          };
        }

        const ruleOutcomes: Array<{ passed: boolean; needsReview?: boolean; reason: string; ref?: unknown }> = [];
        for (const rule of policy.rules) {
          ruleOutcomes.push(evaluateRule(rule, m, publishedSessionsCount, roleCodes, type));
        }

        if (m.status !== 'ACTIVE' || m.user.status !== 'ACTIVE') {
          return {
            status: 'INELIGIBLE',
            reasons: [
              m.status !== 'ACTIVE'
                ? `Registration/membership status is ${m.status} (must be ACTIVE).`
                : `User account status is ${m.user.status} (must be ACTIVE).`,
            ],
            evaluatedAt,
            sourceRefs: { membershipId: m.id, membershipStatus: m.status, userStatus: m.user.status },
          };
        }

        if (ruleOutcomes.some((r) => r.needsReview)) {
          return {
            status: 'NEEDS_REVIEW',
            reasons: ruleOutcomes.filter((r) => r.needsReview || !r.passed).map((r) => r.reason),
            evaluatedAt,
            sourceRefs: { membershipId: m.id },
          };
        }

        const passed =
          policy.mode === 'ANY'
            ? ruleOutcomes.length === 0 || ruleOutcomes.some((r) => r.passed)
            : ruleOutcomes.every((r) => r.passed);

        return {
          status: passed ? 'ELIGIBLE' : 'INELIGIBLE',
          reasons: passed
            ? ['All eligibility criteria satisfied.']
            : ruleOutcomes.filter((r) => !r.passed).map((r) => r.reason),
          evaluatedAt,
          sourceRefs: { membershipId: m.id },
        };
      };

      const publishedSpeakerAssignments =
        m.speakerProfile?.sessionSpeakers.filter((ss) => ss.session.status === 'PUBLISHED') ?? [];
      const chairAssignments = publishedSpeakerAssignments.filter(
        (ss) => ss.isModerator || ss.role === 'MODERATOR'
      );

      for (const rType of targetTypes) {
        if (rType === 'PARTICIPANT') {
          const isParticipant =
            Boolean(m.participantProfile) ||
            m.membershipType === 'PARTICIPANT' ||
            roleCodes.includes('PARTICIPANT');
          if (!isParticipant) continue;

          const entityId = m.participantProfile?.id ?? m.id;
          const category =
            m.participantProfile?.category?.name ??
            m.participantProfile?.participantCategory ??
            'Participant';
          const name = m.user.name.trim();
          const missingData = name.length === 0 ? ['Recipient Full Name is missing'] : [];

          candidates.push({
            recipientKey: buildRecipientKey('PARTICIPANT', entityId),
            recipientType: 'PARTICIPANT',
            recipientEntityId: entityId,
            membershipId: m.id,
            userId: m.userId,
            name,
            email: m.user.email,
            registrationId: m.registrationId,
            accountStatus: m.user.status,
            membershipStatus: m.status,
            categoryOrRole: category,
            organization: m.participantProfile?.affiliation ?? null,
            eligibility: buildEligibility('PARTICIPANT', true, ''),
            duplicateStatus,
            missingRequiredData: missingData,
            resolvedFieldData: {
              sessionName: publishedSpeakerAssignments[0]?.session.title ?? null,
              speakerRole: null,
              volunteerRole: null,
            },
          });
        } else if (rType === 'SPEAKER') {
          if (!m.speakerProfile) continue;
          const sp = m.speakerProfile;
          const displayName = (sp.displayName?.trim() || m.user.name).trim();
          const firstAssignment = publishedSpeakerAssignments[0] ?? sp.sessionSpeakers[0];
          candidates.push({
            recipientKey: buildRecipientKey('SPEAKER', sp.id),
            recipientType: 'SPEAKER',
            recipientEntityId: sp.id,
            membershipId: m.id,
            userId: m.userId,
            name: displayName,
            email: m.user.email,
            registrationId: m.registrationId,
            accountStatus: m.user.status,
            membershipStatus: m.status,
            categoryOrRole: sp.speakerType || sp.designation || 'Speaker',
            organization: sp.affiliation ?? null,
            eligibility: buildEligibility('SPEAKER', true, ''),
            duplicateStatus,
            missingRequiredData: displayName.length === 0 ? ['Speaker Name is missing'] : [],
            resolvedFieldData: {
              sessionName: firstAssignment?.session.title ?? null,
              speakerRole: firstAssignment
                ? formatSpeakerRoleLabel(firstAssignment.role, firstAssignment.isModerator)
                : 'Speaker',
              volunteerRole: null,
            },
          });
        } else if (rType === 'VOLUNTEER') {
          if (!m.volunteerProfile) continue;
          const vp = m.volunteerProfile;
          const teamNames = vp.teamMemberships.map((tm) => `${tm.team.name} (${tm.role})`).join(', ');
          const name = m.user.name.trim();
          candidates.push({
            recipientKey: buildRecipientKey('VOLUNTEER', vp.id),
            recipientType: 'VOLUNTEER',
            recipientEntityId: vp.id,
            membershipId: m.id,
            userId: m.userId,
            name,
            email: m.user.email,
            registrationId: m.registrationId,
            accountStatus: m.user.status,
            membershipStatus: m.status,
            categoryOrRole: teamNames || 'Volunteer',
            organization: m.participantProfile?.affiliation ?? null,
            eligibility: buildEligibility('VOLUNTEER', true, ''),
            duplicateStatus,
            missingRequiredData: name.length === 0 ? ['Volunteer Name is missing'] : [],
            resolvedFieldData: {
              sessionName: null,
              speakerRole: null,
              volunteerRole: teamNames || 'Conference Volunteer',
            },
          });
        } else if (rType === 'SESSION_CHAIR') {
          const isChair = chairAssignments.length > 0 || m.trackChairAssignments.length > 0;
          if (!isChair) continue;
          const name = m.user.name.trim();
          const trackRole = m.trackChairAssignments[0]?.track.name
            ? `Track Chair — ${m.trackChairAssignments[0].track.name}`
            : 'Session Chair / Moderator';
          candidates.push({
            recipientKey: buildRecipientKey('SESSION_CHAIR', m.id),
            recipientType: 'SESSION_CHAIR',
            recipientEntityId: m.id,
            membershipId: m.id,
            userId: m.userId,
            name,
            email: m.user.email,
            registrationId: m.registrationId,
            accountStatus: m.user.status,
            membershipStatus: m.status,
            categoryOrRole: trackRole,
            organization: m.speakerProfile?.affiliation ?? m.participantProfile?.affiliation ?? null,
            eligibility: buildEligibility('SESSION_CHAIR', true, ''),
            duplicateStatus,
            missingRequiredData: name.length === 0 ? ['Session Chair Name is missing'] : [],
            resolvedFieldData: {
              sessionName: chairAssignments[0]?.session.title ?? null,
              speakerRole: 'Session Chair / Moderator',
              volunteerRole: null,
            },
          });
        } else if (rType === 'ORGANIZER') {
          const isOrganizer =
            roleCodes.includes('ADMINISTRATOR') || roleCodes.includes('ORGANIZER');
          if (!isOrganizer) continue;
          const name = m.user.name.trim();
          candidates.push({
            recipientKey: buildRecipientKey('ORGANIZER', m.id),
            recipientType: 'ORGANIZER',
            recipientEntityId: m.id,
            membershipId: m.id,
            userId: m.userId,
            name,
            email: m.user.email,
            registrationId: m.registrationId,
            accountStatus: m.user.status,
            membershipStatus: m.status,
            categoryOrRole: roleCodes.includes('ADMINISTRATOR') ? 'Administrator' : 'Organizer',
            organization: m.participantProfile?.affiliation ?? null,
            eligibility: buildEligibility('ORGANIZER', true, ''),
            duplicateStatus,
            missingRequiredData: name.length === 0 ? ['Organizer Name is missing'] : [],
            resolvedFieldData: {
              sessionName: null,
              speakerRole: null,
              volunteerRole: null,
            },
          });
        }
      }
    }

    return { certificateType: certType, candidates };
  }

  async searchRecipients(context: AuthorizationContext, input: ParsedSearchRecipientsQuery) {
    assertPermissions(
      context,
      ['certificate.issue', 'certificate.template.read', 'certificate.template.manage'],
      'ANY'
    );
    await this.typesService.ensureDefaultTypesForEdition(
      context.organizationId,
      context.conferenceEditionId
    );

    const { candidates } = await this.loadEditionCandidatePool(
      context.conferenceEditionId,
      input.certificateTypeId,
      input.recipientType
    );

    let filtered = candidates;
    if (input.q?.trim()) {
      const q = input.q.trim().toLowerCase();
      filtered = filtered.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.registrationId.toLowerCase().includes(q) ||
          (c.categoryOrRole?.toLowerCase().includes(q) ?? false) ||
          (c.organization?.toLowerCase().includes(q) ?? false)
      );
    }

    if (input.category?.trim()) {
      const cat = input.category.trim().toLowerCase();
      filtered = filtered.filter((c) => c.categoryOrRole?.toLowerCase() === cat);
    }

    if (input.eligibilityStatus) {
      filtered = filtered.filter((c) => c.eligibility.status === input.eligibilityStatus);
    }

    const dir = input.sortOrder === 'desc' ? -1 : 1;
    filtered.sort((a, b) => {
      const valA = (a[input.sortBy] ?? '').toString().toLowerCase();
      const valB = (b[input.sortBy] ?? '').toString().toLowerCase();
      return valA.localeCompare(valB) * dir;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / input.limit));
    const start = (input.page - 1) * input.limit;
    const items = filtered.slice(start, start + input.limit);

    return {
      items,
      total,
      page: input.page,
      limit: input.limit,
      totalPages,
      summary: {
        eligible: filtered.filter((c) => c.eligibility.status === 'ELIGIBLE').length,
        ineligible: filtered.filter((c) => c.eligibility.status === 'INELIGIBLE').length,
        needsReview: filtered.filter((c) => c.eligibility.status === 'NEEDS_REVIEW').length,
        alreadyIssued: filtered.filter((c) => c.duplicateStatus.outcome === 'ALREADY_ISSUED').length,
      },
    };
  }

  async createSelectionSnapshot(
    context: AuthorizationContext,
    input: ParsedCreateSelectionSnapshot
  ) {
    assertPermissions(context, ['certificate.issue']);
    const { organizationId, conferenceEditionId, userId } = context;

    const template = await this.prisma.certificateTemplate.findFirst({
      where: { id: input.templateId, conferenceEditionId },
      select: { id: true, title: true, status: true, activeVersionId: true, latestVersionNumber: true },
    });
    if (!template || template.status !== 'ACTIVE' || !template.activeVersionId) {
      throw new AppError(
        'Selected template must be ACTIVE with a saved active version before issuance.',
        400,
        'TEMPLATE_NOT_ACTIVE'
      );
    }

    const { certificateType, candidates } = await this.loadEditionCandidatePool(
      conferenceEditionId,
      input.certificateTypeId,
      input.recipientType
    );
    if (!certificateType.isActive) {
      throw new AppError('Selected certificate type is inactive.', 400, 'CERTIFICATE_TYPE_INACTIVE');
    }

    let selected: DiscoveredRecipientRecord[];
    if (input.mode === 'EXPLICIT') {
      const keySet = new Set(input.recipientKeys ?? []);
      selected = candidates.filter((c) => keySet.has(c.recipientKey));
      if (selected.length === 0) {
        throw new AppError('No valid recipients found in this conference edition for selection.', 400, 'NO_RECIPIENTS_SELECTED');
      }
    } else {
      selected = candidates;
      if (input.q?.trim()) {
        const q = input.q.trim().toLowerCase();
        selected = selected.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.email.toLowerCase().includes(q) ||
            c.registrationId.toLowerCase().includes(q)
        );
      }
      if (input.category?.trim()) {
        const cat = input.category.trim().toLowerCase();
        selected = selected.filter((c) => c.categoryOrRole?.toLowerCase() === cat);
      }
      if (input.eligibilityStatus) {
        selected = selected.filter((c) => c.eligibility.status === input.eligibilityStatus);
      }
      if (input.excludeAlreadyIssued) {
        selected = selected.filter((c) => c.duplicateStatus.outcome === 'NEW_ISSUANCE');
      }
      if (selected.length === 0) {
        throw new AppError('No matching recipients found for selection criteria.', 400, 'NO_RECIPIENTS_MATCHED');
      }
    }

    // Deduplicate by membershipId so one User isn't duplicated within the same batch
    const seenMember = new Set<string>();
    const deduped: DiscoveredRecipientRecord[] = [];
    for (const c of selected) {
      if (seenMember.has(c.membershipId)) continue;
      seenMember.add(c.membershipId);
      deduped.push(c);
    }

    const snapshot = await this.prisma.certificateSelectionSnapshot.create({
      data: {
        organizationId,
        conferenceEditionId,
        certificateTypeId: certificateType.id,
        templateId: template.id,
        recipientType: input.recipientType ?? null,
        criteria: {
          mode: input.mode,
          q: input.q ?? null,
          category: input.category ?? null,
          eligibilityStatus: input.eligibilityStatus ?? null,
          excludeAlreadyIssued: input.excludeAlreadyIssued ?? false,
        } as Prisma.InputJsonValue,
        recipientKeys: deduped.map((c) => c.recipientKey),
        totalMatched: deduped.length,
        createdByUserId: userId,
        expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      },
    });

    const readyItems = deduped.filter(
      (c) =>
        c.eligibility.status === 'ELIGIBLE' &&
        c.missingRequiredData.length === 0 &&
        c.duplicateStatus.outcome === 'NEW_ISSUANCE'
    );
    const duplicateItems = deduped.filter(
      (c) => c.duplicateStatus.outcome === 'ALREADY_ISSUED'
    );

    const userIdsWithAccount = Array.from(
      new Set(deduped.map((c) => c.userId).filter((id): id is string => Boolean(id)))
    );
    const activeTokenUserRows =
      userIdsWithAccount.length > 0
        ? await this.prisma.deviceToken.findMany({
            where: { userId: { in: userIdsWithAccount }, isActive: true },
            distinct: ['userId'],
            select: { userId: true },
          })
        : [];
    const usersWithDeviceSet = new Set(activeTokenUserRows.map((r) => r.userId));

    const appAccountCount = deduped.filter((c) => Boolean(c.userId)).length;
    const activePushDeviceCount = deduped.filter(
      (c) => Boolean(c.userId) && usersWithDeviceSet.has(c.userId)
    ).length;
    const verifiedEmailCount = deduped.filter((c) => Boolean(c.email?.trim())).length;
    const noDeliveryChannelCount = deduped.filter(
      (c) => !c.userId && !c.email?.trim()
    ).length;

    return {
      snapshotId: snapshot.id,
      expiresAt: snapshot.expiresAt.toISOString(),
      template: {
        id: template.id,
        title: template.title,
        activeVersionId: template.activeVersionId,
        versionNumber: template.latestVersionNumber,
      },
      certificateType: {
        id: certificateType.id,
        code: certificateType.code,
        name: certificateType.name,
        allowMultipleIssuances: certificateType.allowMultipleIssuances,
        allowReissue: certificateType.allowReissue,
      },
      summary: {
        totalSelected: deduped.length,
        readyCount: readyItems.length,
        ineligibleCount: deduped.filter((c) => c.eligibility.status === 'INELIGIBLE').length,
        needsReviewCount: deduped.filter((c) => c.eligibility.status === 'NEEDS_REVIEW').length,
        duplicateCount: duplicateItems.length,
        reissuableDuplicateCount: duplicateItems.filter((c) => c.duplicateStatus.canReissue).length,
        missingDataCount: deduped.filter((c) => c.missingRequiredData.length > 0).length,
        appAccountCount,
        activePushDeviceCount,
        verifiedEmailCount,
        noDeliveryChannelCount,
      },
      previewSample: deduped.slice(0, 20),
    };
  }
}

function evaluateRule(
  rule: EligibilityRuleConfig,
  membership: any,
  publishedSessionsCount: number,
  roleCodes: string[],
  recipientType: CertificateRecipientType
): { passed: boolean; needsReview?: boolean; reason: string } {
  switch (rule.type) {
    case 'ACTIVE_MEMBERSHIP': {
      const ok = membership.status === 'ACTIVE' && membership.user?.status === 'ACTIVE';
      return {
        passed: ok,
        reason: ok ? 'Active conference membership verified.' : `Membership is ${membership.status}.`,
      };
    }
    case 'EVENT_CHECKED_IN': {
      const count = membership.eventAttendances?.length ?? 0;
      return {
        passed: count > 0,
        reason:
          count > 0
            ? 'Conference event check-in verified.'
            : 'No conference event check-in record found.',
      };
    }
    case 'MIN_ATTENDANCE_PERCENTAGE': {
      const required = rule.minPercent ?? 50;
      if (publishedSessionsCount === 0) {
        return {
          passed: false,
          needsReview: true,
          reason: 'Cannot evaluate attendance percentage (0 published sessions).',
        };
      }
      const attended = (membership.sessionAttendances ?? []).filter(
        (a: any) => a.status === 'PRESENT' || a.status === 'LATE'
      ).length;
      const pct = Math.round((attended / publishedSessionsCount) * 100);
      return {
        passed: pct >= required,
        reason:
          pct >= required
            ? `Session attendance ${pct}% meets ${required}% requirement.`
            : `Session attendance ${pct}% is below required ${required}%.`,
      };
    }
    case 'SPEAKER_CONFIRMED': {
      const status = membership.speakerProfile?.status;
      return {
        passed: status === 'CONFIRMED',
        reason:
          status === 'CONFIRMED'
            ? 'Speaker profile confirmed.'
            : `Speaker status is ${status ?? 'MISSING'}, not CONFIRMED.`,
      };
    }
    case 'SPEAKER_ASSIGNED_PUBLISHED_SESSION': {
      const count = (membership.speakerProfile?.sessionSpeakers ?? []).filter(
        (ss: any) => ss.session?.status === 'PUBLISHED'
      ).length;
      return {
        passed: count > 0,
        reason:
          count > 0
            ? `Assigned to ${count} published session(s).`
            : 'No published session speaker assignment found.',
      };
    }
    case 'SESSION_CHAIR_ASSIGNED': {
      const modCount = (membership.speakerProfile?.sessionSpeakers ?? []).filter(
        (ss: any) =>
          ss.session?.status === 'PUBLISHED' && (ss.isModerator || ss.role === 'MODERATOR')
      ).length;
      const chairCount = membership.trackChairAssignments?.length ?? 0;
      const ok = modCount > 0 || chairCount > 0;
      return {
        passed: ok,
        reason: ok
          ? 'Session moderator / track chair assignment verified.'
          : 'No session moderator or track chair assignment found.',
      };
    }
    case 'VOLUNTEER_ACTIVE': {
      const status = membership.volunteerProfile?.status;
      return {
        passed: status === 'ACTIVE',
        reason:
          status === 'ACTIVE'
            ? 'Volunteer profile is ACTIVE.'
            : `Volunteer status is ${status ?? 'MISSING'}.`,
      };
    }
    case 'VOLUNTEER_SHIFT_COMPLETED': {
      const completedShifts = (membership.volunteerProfile?.shiftAssignments ?? []).filter(
        (sa: any) => sa.status === 'COMPLETED'
      ).length;
      const attendedShifts = (membership.volunteerProfile?.shiftAttendances ?? []).filter(
        (va: any) => va.status === 'PRESENT' || va.status === 'LATE'
      ).length;
      const ok = completedShifts > 0 || attendedShifts > 0;
      return {
        passed: ok,
        reason: ok
          ? 'Completed volunteer shift or attendance verified.'
          : 'No completed volunteer shift or verified attendance found.',
      };
    }
    case 'ORGANIZER_ROLE': {
      const ok = roleCodes.includes('ADMINISTRATOR') || roleCodes.includes('ORGANIZER');
      return {
        passed: ok,
        reason: ok
          ? 'Authorized Organizer / Administrator role verified.'
          : `No Organizer or Administrator role assigned for ${recipientType}.`,
      };
    }
    default:
      return { passed: false, needsReview: true, reason: 'Unsupported eligibility rule.' };
  }
}

export function resolveCertificateFieldValuesForRecipient(params: {
  recipient: DiscoveredRecipientRecord;
  conferenceName: string;
  editionCode: string;
  startDate: Date;
  endDate: Date;
  timezone: string;
  venueName?: string | null;
  certificateTypeName: string;
  certificateNumber: string;
  verificationToken?: string;
}): Record<string, string> {
  const { recipient } = params;
  const tokens = recipient.name.trim().split(/\s+/).filter(Boolean);
  const firstName = tokens[0] ?? recipient.name;
  const lastName = tokens.length > 1 ? tokens.slice(1).join(' ') : '';

  const fmtDate = (d: Date) =>
    new Intl.DateTimeFormat('en-US', {
      timeZone: params.timezone || 'UTC',
      dateStyle: 'medium',
    }).format(d);

  return {
    'recipient.fullName': recipient.name,
    'recipient.firstName': firstName,
    'recipient.lastName': lastName,
    'recipient.email': recipient.email,
    'recipient.registrationId': recipient.registrationId,
    'recipient.participantCategory': recipient.categoryOrRole ?? '',
    'conference.name': params.conferenceName,
    'conference.edition': params.editionCode,
    'conference.startDate': fmtDate(params.startDate),
    'conference.endDate': fmtDate(params.endDate),
    'conference.location': params.venueName ?? '',
    'participation.sessionName': recipient.resolvedFieldData.sessionName ?? '',
    'participation.speakerRole': recipient.resolvedFieldData.speakerRole ?? '',
    'participation.volunteerRole': recipient.resolvedFieldData.volunteerRole ?? '',
    'certificate.type': params.certificateTypeName,
    'certificate.number': params.certificateNumber,
    'certificate.verificationQr': buildPublicVerificationUrl(
      params.verificationToken ?? 'PREVIEW_TOKEN'
    ),
  };
}
