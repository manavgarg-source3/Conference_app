import { AnnouncementPriority, AnnouncementStatus, type Prisma, type PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { logger } from '../../common/logger/logger.js';
import { assertPermissions, type AuthorizationContext } from '../authorization/authorization.service.js';
import type { CreateAnnouncementInput, UpdateAnnouncementInput } from './announcement-validation.js';
import type { NotificationService } from '../notifications/notification.service.js';

type Tx = Prisma.TransactionClient;
type Audience = CreateAnnouncementInput['audiences'][number];
const includedAnnouncement = {
  audiences: { select: { audience: true } },
  tracks: { include: { track: { select: { id: true, name: true } } } },
  author: { select: { user: { select: { name: true } } } },
  _count: { select: { recipients: true } },
} satisfies Prisma.AnnouncementInclude;

const notFound = () => new AppError('Announcement not found.', 404, 'ANNOUNCEMENT_NOT_FOUND');
const badTransition = () => new AppError('This announcement cannot make that lifecycle transition.', 409, 'INVALID_ANNOUNCEMENT_TRANSITION');

function validateExpiry(expiresAt: Date | null | undefined, base: Date, field: string) {
  if (expiresAt && expiresAt <= base) {
    throw new AppError(`${field} must be later than publication time.`, 400, 'INVALID_ANNOUNCEMENT_EXPIRY');
  }
}

export class AnnouncementService {
  constructor(
    private readonly client: PrismaClient,
    private readonly notificationService?: NotificationService | undefined
  ) {}

  async listAdmin(context: AuthorizationContext, filters: {
    page: number; limit: number; q?: string | undefined; status?: string | undefined; priority?: string | undefined; publishedFrom?: string | undefined; publishedTo?: string | undefined;
  }) {
    assertPermissions(context, ['announcement.admin.read', 'announcement.manage'], 'ANY');
    const where: Prisma.AnnouncementWhereInput = {
      conferenceEditionId: context.conferenceEditionId,
      ...(filters.status ? { status: filters.status as AnnouncementStatus } : {}),
      ...(filters.priority ? { priority: filters.priority as AnnouncementPriority } : {}),
      ...(filters.q ? { OR: [
        { title: { contains: filters.q, mode: 'insensitive' } },
        { summary: { contains: filters.q, mode: 'insensitive' } },
        { body: { contains: filters.q, mode: 'insensitive' } },
      ] } : {}),
      ...(filters.publishedFrom || filters.publishedTo ? { publishedAt: {
        ...(filters.publishedFrom ? { gte: new Date(filters.publishedFrom) } : {}),
        ...(filters.publishedTo ? { lte: new Date(filters.publishedTo) } : {}),
      } } : {}),
    };
    const [items, total, grouped, unread] = await Promise.all([
      this.client.announcement.findMany({
        where, include: includedAnnouncement, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: (filters.page - 1) * filters.limit, take: filters.limit,
      }),
      this.client.announcement.count({ where }),
      this.client.announcement.groupBy({ by: ['status'], where: { conferenceEditionId: context.conferenceEditionId }, _count: { _all: true } }),
      this.client.announcementRecipient.count({ where: {
        conferenceEditionId: context.conferenceEditionId, readAt: null,
        membership: { status: 'ACTIVE', user: { status: 'ACTIVE' } },
        announcement: { status: 'PUBLISHED', OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      } }),
    ]);
    const counts = Object.fromEntries(grouped.map(({ status, _count }) => [status, _count._all]));
    return {
      announcements: items.map((item) => this.serialize(item)),
      pagination: { page: filters.page, limit: filters.limit, total, totalPages: Math.ceil(total / filters.limit) },
      metrics: {
        total: Object.values(counts).reduce((sum, count) => sum + count, 0),
        draft: counts.DRAFT ?? 0, scheduled: counts.SCHEDULED ?? 0, published: counts.PUBLISHED ?? 0,
        archived: counts.ARCHIVED ?? 0, unreadRecipients: unread,
      },
    };
  }

  async getAdmin(context: AuthorizationContext, announcementId: string) {
    assertPermissions(context, ['announcement.admin.read', 'announcement.manage'], 'ANY');
    const item = await this.client.announcement.findFirst({
      where: { id: announcementId, conferenceEditionId: context.conferenceEditionId }, include: includedAnnouncement,
    });
    if (!item) throw notFound();
    return this.serialize(item);
  }

  async eligibleAudience(context: AuthorizationContext) {
    assertPermissions(context, ['announcement.create', 'announcement.manage'], 'ANY');
    const [tracks, edition] = await Promise.all([
      this.client.programmeTrack.findMany({
        where: { conferenceEditionId: context.conferenceEditionId, isActive: true },
        select: { id: true, name: true }, orderBy: { displayOrder: 'asc' },
      }),
      this.client.conferenceEdition.findUnique({ where: { id: context.conferenceEditionId }, select: { timezone: true } }),
    ]);
    return {
      audiences: [
        { code: 'ALL_MEMBERS', name: 'All active members' },
        { code: 'PARTICIPANTS', name: 'Participants' },
        { code: 'SPEAKERS', name: 'Speakers' },
        { code: 'VOLUNTEERS', name: 'Volunteers' },
        { code: 'ORGANIZERS', name: 'Organizers and administrators', requiresPermission: 'announcement.target.admin' },
        { code: 'TRACK_SPECIFIC', name: 'Track chairs and assigned speakers' },
      ],
      canTargetOrganizers: context.permissionCodes.includes('announcement.target.admin') || context.permissionCodes.includes('announcement.manage'),
      timezone: edition?.timezone ?? 'UTC',
      tracks,
    };
  }

  async createDraft(context: AuthorizationContext, input: CreateAnnouncementInput) {
    assertPermissions(context, ['announcement.create', 'announcement.manage'], 'ANY');
    this.assertTargetAllowed(context, input.audiences);
    const now = new Date();
    validateExpiry(input.expiresAt ? new Date(input.expiresAt) : null, now, 'Expiry');
    return this.client.$transaction(async (tx) => {
      await this.validateTracks(tx, context.conferenceEditionId, input.audiences, input.trackIds);
      const announcement = await tx.announcement.create({
        data: {
          conferenceEditionId: context.conferenceEditionId,
          organizationId: context.organizationId,
          authorMembershipId: context.membershipId,
          title: input.title,
          summary: input.summary ?? null,
          body: input.body,
          priority: input.priority,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
          audiences: { create: input.audiences.map((audience) => ({ audience })) },
          tracks: { create: input.trackIds.map((trackId) => ({ trackId })) },
        }, include: includedAnnouncement,
      });
      await this.audit(tx, context, 'announcement.created', announcement.id, { status: 'DRAFT' });
      return this.serialize(announcement);
    });
  }

  async createAndPublish(context: AuthorizationContext, input: CreateAnnouncementInput) {
    if (!context.permissionCodes.includes('announcement.manage')) {
      assertPermissions(context, ['announcement.create', 'announcement.publish'], 'ALL');
    }
    this.assertTargetAllowed(context, input.audiences);
    validateExpiry(input.expiresAt ? new Date(input.expiresAt) : null, new Date(), 'Expiry');
    const announcementId = await this.client.$transaction(async (tx) => {
      await this.validateTracks(tx, context.conferenceEditionId, input.audiences, input.trackIds);
      const announcement = await tx.announcement.create({
        data: {
          conferenceEditionId: context.conferenceEditionId,
          organizationId: context.organizationId,
          authorMembershipId: context.membershipId,
          title: input.title,
          summary: input.summary ?? null,
          body: input.body,
          priority: input.priority,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
          audiences: { create: input.audiences.map((audience) => ({ audience })) },
          tracks: { create: input.trackIds.map((trackId) => ({ trackId })) },
        }, select: { id: true },
      });
      await this.audit(tx, context, 'announcement.created', announcement.id, { status: 'DRAFT' });
      await this.publishLocked(tx, announcement.id, context.conferenceEditionId, context.userId, ['DRAFT']);
      return announcement.id;
    });
    return this.getAdmin(context, announcementId);
  }

  async updateDraft(context: AuthorizationContext, announcementId: string, input: UpdateAnnouncementInput) {
    assertPermissions(context, ['announcement.update', 'announcement.manage'], 'ANY');
    return this.client.$transaction(async (tx) => {
      await this.lockAnnouncement(tx, announcementId, context.conferenceEditionId);
      const existing = await tx.announcement.findFirst({
        where: { id: announcementId, conferenceEditionId: context.conferenceEditionId }, include: { audiences: true, tracks: true },
      });
      if (!existing) throw notFound();
      if (existing.status !== 'DRAFT') throw badTransition();
      const audiences = input.audiences ?? existing.audiences.map(({ audience }) => audience);
      const trackIds = input.trackIds ?? existing.tracks.map(({ trackId }) => trackId);
      this.assertTargetAllowed(context, audiences);
      if (audiences.includes('TRACK_SPECIFIC') !== (trackIds.length > 0)) throw new AppError('Track targeting requires at least one track.', 400, 'INVALID_ANNOUNCEMENT_AUDIENCE');
      await this.validateTracks(tx, context.conferenceEditionId, audiences, trackIds);
      const expiresAt = input.expiresAt === undefined ? existing.expiresAt : input.expiresAt ? new Date(input.expiresAt) : null;
      validateExpiry(expiresAt, new Date(), 'Expiry');
      await tx.announcementAudience.deleteMany({ where: { announcementId, conferenceEditionId: context.conferenceEditionId } });
      await tx.announcementTrack.deleteMany({ where: { announcementId, conferenceEditionId: context.conferenceEditionId } });
      const item = await tx.announcement.update({
        where: { id: announcementId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.summary !== undefined ? { summary: input.summary } : {}),
          ...(input.body !== undefined ? { body: input.body } : {}),
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
          ...(input.expiresAt !== undefined ? { expiresAt } : {}),
          audiences: { create: audiences.map((audience) => ({ audience })) },
          tracks: { create: trackIds.map((trackId) => ({ trackId })) },
        }, include: includedAnnouncement,
      });
      await this.audit(tx, context, 'announcement.edited', announcementId, { fields: Object.keys(input) });
      return this.serialize(item);
    });
  }

  async schedule(context: AuthorizationContext, announcementId: string, scheduledAt: string) {
    assertPermissions(context, ['announcement.schedule', 'announcement.manage'], 'ANY');
    const at = new Date(scheduledAt);
    if (at <= new Date()) throw new AppError('Scheduled time must be in the future.', 400, 'INVALID_SCHEDULE_TIME');
    await this.client.$transaction(async (tx) => {
      await this.lockAnnouncement(tx, announcementId, context.conferenceEditionId);
      const existing = await tx.announcement.findFirst({ where: { id: announcementId, conferenceEditionId: context.conferenceEditionId } });
      if (!existing || !['DRAFT', 'SCHEDULED'].includes(existing.status)) throw existing ? badTransition() : notFound();
      validateExpiry(existing.expiresAt, at, 'Expiry');
      const result = await tx.announcement.update({ where: { id: announcementId }, data: { status: 'SCHEDULED', scheduledAt: at } });
      await this.audit(tx, context, existing.status === 'SCHEDULED' ? 'announcement.rescheduled' : 'announcement.scheduled', announcementId, { scheduledAt: at.toISOString() });
      return result;
    });
    return this.getAdmin(context, announcementId);
  }

  async publishNow(context: AuthorizationContext, announcementId: string) {
    assertPermissions(context, ['announcement.publish', 'announcement.manage'], 'ANY');
    await this.client.$transaction(async (tx) => {
      const result = await this.publishLocked(tx, announcementId, context.conferenceEditionId, context.userId, ['DRAFT', 'SCHEDULED']);
      if (result) return result;
      const current = await tx.announcement.findFirst({ where: { id: announcementId, conferenceEditionId: context.conferenceEditionId }, select: { status: true } });
      if (!current) throw notFound();
      if (current.status !== 'PUBLISHED') throw badTransition();
    });
    return this.getAdmin(context, announcementId);
  }

  async cancelScheduled(context: AuthorizationContext, announcementId: string) {
    assertPermissions(context, ['announcement.schedule', 'announcement.manage'], 'ANY');
    await this.client.$transaction(async (tx) => {
      await this.lockAnnouncement(tx, announcementId, context.conferenceEditionId);
      const existing = await tx.announcement.findFirst({ where: { id: announcementId, conferenceEditionId: context.conferenceEditionId } });
      if (!existing) throw notFound();
      if (existing.status !== 'SCHEDULED') throw badTransition();
      const item = await tx.announcement.update({ where: { id: announcementId }, data: { status: 'CANCELLED', scheduledAt: null } });
      await this.audit(tx, context, 'announcement.cancelled', announcementId, { previousStatus: existing.status });
      return item;
    });
    return this.getAdmin(context, announcementId);
  }

  async archive(context: AuthorizationContext, announcementId: string) {
    assertPermissions(context, ['announcement.archive', 'announcement.manage'], 'ANY');
    await this.client.$transaction(async (tx) => {
      await this.lockAnnouncement(tx, announcementId, context.conferenceEditionId);
      const existing = await tx.announcement.findFirst({ where: { id: announcementId, conferenceEditionId: context.conferenceEditionId } });
      if (!existing) throw notFound();
      if (existing.status !== 'PUBLISHED') throw badTransition();
      const item = await tx.announcement.update({ where: { id: announcementId }, data: { status: 'ARCHIVED', archivedAt: new Date() } });
      await this.audit(tx, context, 'announcement.archived', announcementId, {});
      return item;
    });
    return this.getAdmin(context, announcementId);
  }

  async analytics(context: AuthorizationContext, announcementId: string) {
    assertPermissions(context, ['announcement.analytics.read', 'announcement.manage'], 'ANY');
    const announcement = await this.client.announcement.findFirst({
      where: { id: announcementId, conferenceEditionId: context.conferenceEditionId }, select: { id: true },
    });
    if (!announcement) throw notFound();
    const [total, read] = await Promise.all([
      this.client.announcementRecipient.count({ where: { announcementId, conferenceEditionId: context.conferenceEditionId } }),
      this.client.announcementRecipient.count({ where: { announcementId, conferenceEditionId: context.conferenceEditionId, readAt: { not: null } } }),
    ]);
    return { totalRecipients: total, readCount: read, unreadCount: total - read, readPercentage: total ? Math.round((read / total) * 1000) / 10 : 0 };
  }

  async listForMember(context: AuthorizationContext, filters: { page: number; limit: number; read?: 'read' | 'unread' | undefined }) {
    assertPermissions(context, ['announcement.read']);
    const now = new Date();
    const where: Prisma.AnnouncementRecipientWhereInput = {
      membershipId: context.membershipId,
      conferenceEditionId: context.conferenceEditionId,
      ...(filters.read === 'read' ? { readAt: { not: null } } : filters.read === 'unread' ? { readAt: null } : {}),
      announcement: { status: 'PUBLISHED', OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
    };
    const [items, total] = await Promise.all([
      this.client.announcementRecipient.findMany({
        where, include: { announcement: { select: { id: true, title: true, summary: true, body: true, priority: true, publishedAt: true, expiresAt: true } } },
        orderBy: { announcement: { publishedAt: 'desc' } }, skip: (filters.page - 1) * filters.limit, take: filters.limit,
      }),
      this.client.announcementRecipient.count({ where }),
    ]);
    return { announcements: items.map(({ announcement, readAt }) => ({ ...announcement, readAt })), pagination: { page: filters.page, limit: filters.limit, total, totalPages: Math.ceil(total / filters.limit) } };
  }

  async getForMember(context: AuthorizationContext, announcementId: string) {
    assertPermissions(context, ['announcement.read']);
    const recipient = await this.client.announcementRecipient.findFirst({
      where: {
        announcementId, membershipId: context.membershipId, conferenceEditionId: context.conferenceEditionId,
        announcement: { status: 'PUBLISHED', OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      },
      select: { readAt: true, announcement: { select: { id: true, title: true, summary: true, body: true, priority: true, publishedAt: true, expiresAt: true } } },
    });
    if (!recipient) throw notFound();
    return { ...recipient.announcement, readAt: recipient.readAt };
  }

  async markRead(context: AuthorizationContext, announcementId: string) {
    assertPermissions(context, ['announcement.read']);
    const now = new Date();
    const result = await this.client.announcementRecipient.updateMany({
      where: {
        announcementId, membershipId: context.membershipId, conferenceEditionId: context.conferenceEditionId, readAt: null,
        announcement: { status: 'PUBLISHED', OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      }, data: { readAt: now },
    });
    const recipient = await this.client.announcementRecipient.findFirst({
      where: {
        announcementId, membershipId: context.membershipId, conferenceEditionId: context.conferenceEditionId,
        announcement: { status: 'PUBLISHED', OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      },
      select: { readAt: true },
    });
    if (!recipient) throw notFound();
    return { readAt: recipient.readAt, changed: result.count > 0 };
  }

  async unreadCount(context: AuthorizationContext) {
    assertPermissions(context, ['announcement.read']);
    return this.client.announcementRecipient.count({
      where: {
        membershipId: context.membershipId, conferenceEditionId: context.conferenceEditionId, readAt: null,
        announcement: { status: 'PUBLISHED', OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      },
    });
  }

  async publishDueBatch(limit = 25): Promise<number> {
    const due = await this.client.$queryRaw<Array<{ id: string; conferenceEditionId: string }>>`
      SELECT "id", "conferenceEditionId" FROM "Announcement"
      WHERE "status" = 'SCHEDULED' AND "scheduledAt" <= NOW()
      ORDER BY "scheduledAt" ASC LIMIT ${limit}
    `;
    let published = 0;
    for (const item of due) {
      try {
        const result = await this.client.$transaction((tx) => this.publishLocked(
          tx, item.id, item.conferenceEditionId, null, ['SCHEDULED'],
        ));
        if (result?.status === 'PUBLISHED') published += 1;
      } catch (error) {
        // Rollback leaves the row scheduled; the next poll retries safely.
        logger.error({ announcementId: item.id, err: error }, 'Scheduled announcement publication failed; next poll will retry');
      }
    }
    return published;
  }

  private async publishLocked(tx: Tx, announcementId: string, editionId: string, actorUserId: string | null, allowed: string[]) {
    const locked = actorUserId === null
      ? await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Announcement" WHERE "id" = ${announcementId}::uuid AND "conferenceEditionId" = ${editionId}::uuid FOR UPDATE SKIP LOCKED
      `
      : await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Announcement" WHERE "id" = ${announcementId}::uuid AND "conferenceEditionId" = ${editionId}::uuid FOR UPDATE
      `;
    if (!locked.length) return null;
    const item = await tx.announcement.findFirst({
      where: { id: announcementId, conferenceEditionId: editionId }, include: { audiences: true, tracks: true },
    });
    if (!item) return null;
    if (!allowed.includes(item.status)) {
      if (item.status === 'PUBLISHED') return null;
      throw badTransition();
    }
    const now = new Date();
    if (item.expiresAt && item.expiresAt <= now) {
      const cancelled = await tx.announcement.update({ where: { id: item.id }, data: { status: 'CANCELLED', scheduledAt: null } });
      await tx.auditLog.create({ data: {
        organizationId: item.organizationId, conferenceEditionId: editionId, actorUserId,
        action: 'announcement.expired_before_publish', entityType: 'Announcement', entityId: item.id,
      } });
      return cancelled;
    }
    const recipientIds = await this.resolveRecipients(tx, editionId, item.audiences.map(({ audience }) => audience), item.tracks.map(({ trackId }) => trackId));
    if (recipientIds.length) {
      await tx.announcementRecipient.createMany({
        data: recipientIds.map((membershipId) => ({ announcementId: item.id, conferenceEditionId: editionId, membershipId })),
        skipDuplicates: true,
      });
    }
    const published = await tx.announcement.update({ where: { id: item.id }, data: { status: 'PUBLISHED', publishedAt: now, scheduledAt: null } });
    await tx.auditLog.create({ data: {
      organizationId: item.organizationId, conferenceEditionId: editionId, actorUserId,
      action: 'announcement.published', entityType: 'Announcement', entityId: item.id,
      metadata: { recipientCount: recipientIds.length, scheduled: item.status === 'SCHEDULED' },
    } });
    if (this.notificationService && recipientIds.length > 0) {
      const memberships = await tx.conferenceMembership.findMany({
        where: { id: { in: recipientIds } },
        select: { userId: true },
      });
      const userIds = Array.from(new Set(memberships.map((m) => m.userId)));
      void this.notificationService.notifyAnnouncementPublished(
        {
          id: published.id,
          conferenceEditionId: editionId,
          title: published.title,
          summary: published.summary,
          priority: published.priority,
        },
        userIds
      ).catch(() => {});
    }
    return published;
  }

  private async resolveRecipients(tx: Tx, editionId: string, audiences: Audience[], trackIds: string[]) {
    const ids = new Set<string>();
    if (audiences.includes('TRACK_SPECIFIC')) {
      const [chairs, speakers] = await Promise.all([
        tx.programmeTrackChair.findMany({ where: { conferenceEditionId: editionId, trackId: { in: trackIds } }, select: { membershipId: true } }),
        tx.sessionSpeaker.findMany({
          where: { conferenceEditionId: editionId, session: { trackId: { in: trackIds } }, speakerProfile: { status: 'CONFIRMED' } },
          select: { speakerProfile: { select: { membershipId: true } } },
        }),
      ]);
      chairs.forEach(({ membershipId }) => ids.add(membershipId));
      speakers.forEach(({ speakerProfile }) => ids.add(speakerProfile.membershipId));
    }
    const predicates: Prisma.ConferenceMembershipWhereInput[] = [];
    if (audiences.includes('PARTICIPANTS')) predicates.push({ OR: [
      { membershipType: 'PARTICIPANT' }, { participantProfile: { isNot: null } },
      { membershipRoles: { some: { conferenceRole: { code: 'PARTICIPANT' } } } },
    ] });
    if (audiences.includes('SPEAKERS')) predicates.push({ OR: [
      { speakerProfile: { isNot: null } }, { membershipRoles: { some: { conferenceRole: { code: 'SPEAKER' } } } },
    ] });
    if (audiences.includes('VOLUNTEERS')) predicates.push({ membershipRoles: { some: { conferenceRole: { code: 'VOLUNTEER' } } } });
    if (audiences.includes('ORGANIZERS')) predicates.push({ membershipRoles: { some: { conferenceRole: { code: { in: ['ADMINISTRATOR', 'ORGANIZER'] } } } } });
    if (predicates.length || audiences.includes('ALL_MEMBERS')) {
      const memberships = await tx.conferenceMembership.findMany({
        where: {
          conferenceEditionId: editionId, status: 'ACTIVE', user: { status: 'ACTIVE' },
          ...(audiences.includes('ALL_MEMBERS') ? {} : { OR: predicates }),
        }, select: { id: true },
      });
      memberships.forEach(({ id }) => ids.add(id));
    }
    if (!ids.size) return [];
    const active = await tx.conferenceMembership.findMany({
      where: { id: { in: [...ids] }, conferenceEditionId: editionId, status: 'ACTIVE', user: { status: 'ACTIVE' } },
      select: { id: true },
    });
    return active.map(({ id }) => id);
  }

  private async validateTracks(tx: Tx, editionId: string, audiences: Audience[], trackIds: string[]) {
    if (audiences.includes('TRACK_SPECIFIC') !== (trackIds.length > 0)) {
      throw new AppError('Track-specific targeting requires selected programme tracks.', 400, 'INVALID_ANNOUNCEMENT_AUDIENCE');
    }
    if (!trackIds.length) return;
    const tracks = await tx.programmeTrack.findMany({ where: { id: { in: trackIds }, conferenceEditionId: editionId, isActive: true }, select: { id: true } });
    if (tracks.length !== new Set(trackIds).size) throw new AppError('One or more selected tracks are unavailable.', 400, 'INVALID_ANNOUNCEMENT_TRACK');
  }

  private assertTargetAllowed(context: AuthorizationContext, audiences: Audience[]) {
    if (audiences.includes('ORGANIZERS')
      && !context.permissionCodes.includes('announcement.target.admin')
      && !context.permissionCodes.includes('announcement.manage')) {
      throw new AppError('You cannot target administrative audiences.', 403, 'ANNOUNCEMENT_AUDIENCE_FORBIDDEN');
    }
  }

  private async lockAnnouncement(tx: Tx, announcementId: string, editionId: string) {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "Announcement" WHERE "id" = ${announcementId}::uuid AND "conferenceEditionId" = ${editionId}::uuid FOR UPDATE
    `;
    if (!rows.length) throw notFound();
  }

  private async audit(tx: Tx, context: AuthorizationContext, action: string, entityId: string, metadata: Prisma.InputJsonObject) {
    await tx.auditLog.create({
      data: {
        organizationId: context.organizationId, conferenceEditionId: context.conferenceEditionId,
        actorUserId: context.userId, action, entityType: 'Announcement', entityId, metadata,
      },
    });
  }

  private serialize<T extends {
    id: string; title: string; summary: string | null; body: string; priority: string; status: string;
    createdAt: Date; updatedAt: Date; scheduledAt: Date | null; publishedAt: Date | null; expiresAt: Date | null; archivedAt: Date | null;
    audiences?: Array<{ audience: string }>; tracks?: Array<{ track: { id: string; name: string } }>; author?: { user: { name: string } };
    _count?: { recipients: number };
  }>(item: T) {
    return {
      id: item.id, title: item.title, summary: item.summary, body: item.body, priority: item.priority, status: item.status,
      createdAt: item.createdAt, updatedAt: item.updatedAt, scheduledAt: item.scheduledAt, publishedAt: item.publishedAt,
      expiresAt: item.expiresAt, archivedAt: item.archivedAt,
      audiences: item.audiences?.map(({ audience }) => audience) ?? [],
      tracks: item.tracks?.map(({ track }) => track) ?? [],
      authorName: item.author?.user.name ?? null, recipientCount: item._count?.recipients ?? 0,
    };
  }
}
