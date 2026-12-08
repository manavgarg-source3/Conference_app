import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import type { AuthorizationContext } from '../authorization/authorization.service.js';

export interface BookmarkItem {
  sessionId: string;
  bookmarkedAt: string;
}

export class BookmarkService {
  constructor(private readonly client: PrismaClient) {}

  /**
   * List all bookmarked session IDs for the authenticated participant membership
   */
  async listBookmarks(context: AuthorizationContext): Promise<BookmarkItem[]> {
    const { conferenceEditionId, membershipId } = context;
    if (!membershipId) {
      throw new AppError('Participant membership is required', 403, 'MEMBERSHIP_REQUIRED');
    }

    const bookmarks = await this.client.sessionBookmark.findMany({
      where: {
        conferenceEditionId,
        membershipId,
      },
      select: {
        sessionId: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return bookmarks.map((b) => ({
      sessionId: b.sessionId,
      bookmarkedAt: b.createdAt.toISOString(),
    }));
  }

  /**
   * Idempotently bookmark a published session in the conference
   */
  async addBookmark(context: AuthorizationContext, sessionId: string): Promise<{ sessionId: string; bookmarked: boolean }> {
    const { conferenceEditionId, membershipId } = context;
    if (!membershipId) {
      throw new AppError('Participant membership is required', 403, 'MEMBERSHIP_REQUIRED');
    }

    // Verify session belongs to this conference
    const session = await this.client.session.findFirst({
      where: {
        id: sessionId,
        conferenceEditionId,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!session) {
      throw new AppError('Session not found in this conference.', 404, 'SESSION_NOT_FOUND');
    }

    if (session.status !== 'PUBLISHED') {
      throw new AppError('Only published sessions can be bookmarked.', 400, 'SESSION_NOT_PUBLISHED');
    }

    // Idempotent upsert
    await this.client.sessionBookmark.upsert({
      where: {
        sessionId_membershipId: {
          sessionId,
          membershipId,
        },
      },
      create: {
        conferenceEditionId,
        sessionId,
        membershipId,
      },
      update: {},
    });

    return { sessionId, bookmarked: true };
  }

  /**
   * Idempotently delete a bookmark
   */
  async removeBookmark(context: AuthorizationContext, sessionId: string): Promise<{ sessionId: string; bookmarked: boolean }> {
    const { conferenceEditionId, membershipId, userId } = context;
    if (!membershipId) {
      throw new AppError('Participant membership is required', 403, 'MEMBERSHIP_REQUIRED');
    }

    await this.client.sessionBookmark.deleteMany({
      where: {
        sessionId,
        membershipId,
        conferenceEditionId,
      },
    });

    // Immediately cancel any unsent pending session reminders for this participant & session
    if (userId) {
      await this.client.notificationOutbox.updateMany({
        where: {
          type: 'SESSION_REMINDER',
          recipientUserId: userId,
          conferenceEditionId,
          status: { in: ['PENDING', 'FAILED'] },
          data: {
            path: ['sessionId'],
            equals: sessionId,
          },
        },
        data: {
          status: 'CANCELLED',
          processedAt: new Date(),
          lockedAt: null,
          lockedBy: null,
          lastError: 'Participant removed session bookmark',
        },
      });
    }

    return { sessionId, bookmarked: false };
  }
}
