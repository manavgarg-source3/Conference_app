import type { PrismaClient, Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import type { AuthorizationContext } from '../authorization/authorization.service.js';
import type { NotificationService } from '../notifications/notification.service.js';
import type {
  CreateTicketInput,
  CreateMessageInput,
  CreateInternalNoteInput,
  AssignTicketInput,
  UpdateTicketAdminInput,
  ParticipantTicketQuery,
  AdminTicketQuery,
  SupportTicketStatusType,
} from './helpdesk-validation.js';

export class HelpdeskService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly notificationService?: NotificationService | undefined
  ) {}

  private generateTicketNumber(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `TICK-${timestamp}-${random}`;
  }

  // =========================================================================
  // Participant Operations
  // =========================================================================

  async createParticipantTicket(
    authCtx: AuthorizationContext,
    input: CreateTicketInput
  ) {
    const membershipId = authCtx.membershipId;
    if (!membershipId) {
      throw new AppError('Participant membership is required', 403, 'FORBIDDEN');
    }

    if (input.sessionId) {
      const session = await this.prisma.session.findFirst({
        where: { id: input.sessionId, conferenceEditionId: authCtx.conferenceEditionId },
      });
      if (!session) {
        throw new AppError('Referenced session not found in this conference', 404, 'SESSION_NOT_FOUND');
      }
    }

    const ticketNumber = this.generateTicketNumber();

    return this.prisma.$transaction(async (tx) => {
      const ticket = await tx.supportTicket.create({
        data: {
          conferenceEditionId: authCtx.conferenceEditionId,
          membershipId,
          ticketNumber,
          subject: input.subject,
          description: input.description,
          category: input.category,
          priority: input.priority,
          status: 'OPEN',
          sessionId: input.sessionId ?? null,
        },
      });

      const initialMessage = await tx.supportMessage.create({
        data: {
          ticketId: ticket.id,
          senderMembershipId: membershipId,
          message: input.description,
          isInternal: false,
        },
      });

      if (input.attachment) {
        await tx.supportAttachment.create({
          data: {
            ticketId: ticket.id,
            messageId: initialMessage.id,
            uploadedByMembershipId: membershipId,
            fileName: input.attachment.fileName,
            fileUrl: input.attachment.fileUrl,
            mimeType: input.attachment.mimeType,
            fileSize: input.attachment.fileSize,
          },
        });
      }

      await tx.supportTicketHistory.create({
        data: {
          ticketId: ticket.id,
          actorMembershipId: membershipId,
          action: 'CREATED',
          newValue: `Ticket created with category ${input.category} and priority ${input.priority}`,
        },
      });

      return ticket;
    });
  }

  async listParticipantTickets(
    authCtx: AuthorizationContext,
    query: ParticipantTicketQuery
  ) {
    const membershipId = authCtx.membershipId;
    if (!membershipId) {
      throw new AppError('Participant membership is required', 403, 'FORBIDDEN');
    }

    const where: Prisma.SupportTicketWhereInput = {
      conferenceEditionId: authCtx.conferenceEditionId,
      membershipId,
    };

    if (query.status) {
      const statusUpper = query.status.toUpperCase();
      if (statusUpper === 'ACTIVE' || statusUpper === 'OPEN_GROUP') {
        where.status = { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_PARTICIPANT', 'REOPENED'] };
      } else if (statusUpper === 'RESOLVED_GROUP') {
        where.status = { in: ['RESOLVED', 'CLOSED'] };
      } else {
        where.status = statusUpper as SupportTicketStatusType;
      }
    }

    if (query.category) {
      where.category = query.category as any;
    }

    if (query.search) {
      const search = query.search.trim();
      where.OR = [
        { subject: { contains: search, mode: 'insensitive' } },
        { ticketNumber: { contains: search, mode: 'insensitive' } },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [total, tickets] = await Promise.all([
      this.prisma.supportTicket.count({ where }),
      this.prisma.supportTicket.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          session: {
            select: { id: true, title: true, startTime: true, endTime: true },
          },
          messages: {
            where: { isInternal: false },
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              id: true,
              message: true,
              createdAt: true,
              senderMembershipId: true,
              senderMembership: {
                select: {
                  user: { select: { name: true } },
                },
              },
            },
          },
          _count: {
            select: {
              messages: { where: { isInternal: false } },
              attachments: true,
            },
          },
        },
      }),
    ]);

    const formatted = tickets.map((t) => {
      const latestMsg = t.messages[0];
      return {
        id: t.id,
        ticketNumber: t.ticketNumber,
        subject: t.subject,
        description: t.description,
        category: t.category,
        priority: t.priority,
        status: t.status,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        resolvedAt: t.resolvedAt,
        closedAt: t.closedAt,
        session: t.session,
        messageCount: t._count.messages,
        attachmentCount: t._count.attachments,
        latestResponse: latestMsg
          ? {
              message: latestMsg.message,
              createdAt: latestMsg.createdAt,
              isSupport: latestMsg.senderMembershipId !== membershipId,
              senderName: latestMsg.senderMembership.user.name,
            }
          : null,
      };
    });

    return {
      tickets: formatted,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getParticipantTicketDetail(
    authCtx: AuthorizationContext,
    ticketId: string
  ) {
    const membershipId = authCtx.membershipId;
    if (!membershipId) {
      throw new AppError('Participant membership is required', 403, 'FORBIDDEN');
    }

    const ticket = await this.prisma.supportTicket.findFirst({
      where: {
        id: ticketId,
        conferenceEditionId: authCtx.conferenceEditionId,
        membershipId,
      },
      include: {
        session: {
          select: { id: true, title: true, startTime: true, endTime: true, room: { select: { name: true } } },
        },
        attachments: {
          select: {
            id: true,
            fileName: true,
            fileUrl: true,
            mimeType: true,
            fileSize: true,
            createdAt: true,
          },
        },
        messages: {
          where: { isInternal: false }, // Never expose internal notes to participants!
          orderBy: { createdAt: 'asc' },
          include: {
            senderMembership: {
              select: {
                id: true,
                user: { select: { name: true, avatarUrl: true } },
                membershipType: true,
              },
            },
            attachments: {
              select: {
                id: true,
                fileName: true,
                fileUrl: true,
                mimeType: true,
                fileSize: true,
              },
            },
          },
        },
      },
    });

    if (!ticket) {
      throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');
    }

    const messages = ticket.messages.map((m) => ({
      id: m.id,
      message: m.message,
      createdAt: m.createdAt,
      isSupport: m.senderMembershipId !== membershipId,
      senderName: m.senderMembership.user.name,
      senderAvatarUrl: m.senderMembership.user.avatarUrl,
      attachments: m.attachments,
    }));

    return {
      id: ticket.id,
      ticketNumber: ticket.ticketNumber,
      subject: ticket.subject,
      description: ticket.description,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,
      resolvedAt: ticket.resolvedAt,
      closedAt: ticket.closedAt,
      session: ticket.session,
      attachments: ticket.attachments,
      messages,
    };
  }

  async addParticipantMessage(
    authCtx: AuthorizationContext,
    ticketId: string,
    input: CreateMessageInput
  ) {
    const membershipId = authCtx.membershipId;
    if (!membershipId) {
      throw new AppError('Participant membership is required', 403, 'FORBIDDEN');
    }

    const ticket = await this.prisma.supportTicket.findFirst({
      where: {
        id: ticketId,
        conferenceEditionId: authCtx.conferenceEditionId,
        membershipId,
      },
    });

    if (!ticket) {
      throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');
    }

    if (ticket.status === 'CLOSED') {
      throw new AppError('Cannot reply to a closed ticket', 400, 'TICKET_CLOSED');
    }

    // Idempotency check via clientSubmissionId
    if (input.clientSubmissionId) {
      const existing = await this.prisma.supportMessage.findFirst({
        where: {
          ticketId,
          clientSubmissionId: input.clientSubmissionId,
        },
        include: {
          attachments: true,
          senderMembership: { select: { user: { select: { name: true } } } },
        },
      });
      if (existing) {
        return {
          id: existing.id,
          message: existing.message,
          createdAt: existing.createdAt,
          isSupport: false,
          senderName: existing.senderMembership.user.name,
          attachments: existing.attachments,
        };
      }
    }

    return this.prisma.$transaction(async (tx) => {
      let newStatus: SupportTicketStatusType = ticket.status;
      if (ticket.status === 'WAITING_FOR_PARTICIPANT') {
        newStatus = 'IN_PROGRESS';
      } else if (ticket.status === 'RESOLVED') {
        newStatus = 'REOPENED';
      }

      const updatedTicket = await tx.supportTicket.update({
        where: { id: ticketId },
        data: {
          status: newStatus,
          updatedAt: new Date(),
          resolvedAt: newStatus === 'REOPENED' ? null : ticket.resolvedAt,
        },
      });

      const sender = await tx.conferenceMembership.findUnique({
        where: { id: membershipId },
        include: { user: { select: { name: true } } },
      });
      const senderName = sender?.user.name ?? 'Participant';

      const message = await tx.supportMessage.create({
        data: {
          ticketId,
          senderMembershipId: membershipId,
          message: input.message,
          isInternal: false,
          clientSubmissionId: input.clientSubmissionId ?? null,
        },
      });

      let attachments: any[] = [];
      if (input.attachment) {
        const att = await tx.supportAttachment.create({
          data: {
            ticketId,
            messageId: message.id,
            uploadedByMembershipId: membershipId,
            fileName: input.attachment.fileName,
            fileUrl: input.attachment.fileUrl,
            mimeType: input.attachment.mimeType,
            fileSize: input.attachment.fileSize,
          },
        });
        attachments = [att];
      }

      await tx.supportTicketHistory.create({
        data: {
          ticketId,
          actorMembershipId: membershipId,
          action: 'PARTICIPANT_REPLY',
          newValue: `Participant sent reply${newStatus !== ticket.status ? ` (Status changed from ${ticket.status} to ${newStatus})` : ''}`,
        },
      });

      return {
        id: message.id,
        message: message.message,
        createdAt: message.createdAt,
        isSupport: false,
        senderName,
        ticketStatus: updatedTicket.status,
        attachments,
      };
    });
  }

  async closeParticipantTicket(
    authCtx: AuthorizationContext,
    ticketId: string
  ) {
    const membershipId = authCtx.membershipId;
    if (!membershipId) {
      throw new AppError('Participant membership is required', 403, 'FORBIDDEN');
    }

    const ticket = await this.prisma.supportTicket.findFirst({
      where: {
        id: ticketId,
        conferenceEditionId: authCtx.conferenceEditionId,
        membershipId,
      },
    });

    if (!ticket) {
      throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');
    }

    if (ticket.status === 'CLOSED') {
      return ticket;
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.supportTicket.update({
        where: { id: ticketId },
        data: {
          status: 'CLOSED',
          closedAt: new Date(),
        },
      });

      await tx.supportTicketHistory.create({
        data: {
          ticketId,
          actorMembershipId: membershipId,
          action: 'STATUS_CHANGED',
          oldValue: ticket.status,
          newValue: 'CLOSED',
        },
      });

      return updated;
    });
  }

  async reopenParticipantTicket(
    authCtx: AuthorizationContext,
    ticketId: string
  ) {
    const membershipId = authCtx.membershipId;
    if (!membershipId) {
      throw new AppError('Participant membership is required', 403, 'FORBIDDEN');
    }

    const ticket = await this.prisma.supportTicket.findFirst({
      where: {
        id: ticketId,
        conferenceEditionId: authCtx.conferenceEditionId,
        membershipId,
      },
    });

    if (!ticket) {
      throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');
    }

    if (ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED') {
      throw new AppError('Only resolved or closed tickets can be reopened', 400, 'INVALID_TRANSITION');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.supportTicket.update({
        where: { id: ticketId },
        data: {
          status: 'REOPENED',
          resolvedAt: null,
          closedAt: null,
        },
      });

      await tx.supportTicketHistory.create({
        data: {
          ticketId,
          actorMembershipId: membershipId,
          action: 'STATUS_CHANGED',
          oldValue: ticket.status,
          newValue: 'REOPENED',
        },
      });

      return updated;
    });
  }

  // =========================================================================
  // Admin & Support Staff Operations
  // =========================================================================

  async getAdminMetrics(authCtx: AuthorizationContext) {
    const editionId = authCtx.conferenceEditionId;

    const [
      totalTickets,
      openTickets,
      unassignedTickets,
      awaitingSupportTickets,
      awaitingParticipantTickets,
      resolvedTickets,
      closedTickets,
      highPriorityTickets,
    ] = await Promise.all([
      this.prisma.supportTicket.count({ where: { conferenceEditionId: editionId } }),
      this.prisma.supportTicket.count({
        where: {
          conferenceEditionId: editionId,
          status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_PARTICIPANT', 'REOPENED'] },
        },
      }),
      this.prisma.supportTicket.count({
        where: {
          conferenceEditionId: editionId,
          assignedToMembershipId: null,
          status: { in: ['OPEN', 'REOPENED', 'IN_PROGRESS'] },
        },
      }),
      this.prisma.supportTicket.count({
        where: {
          conferenceEditionId: editionId,
          status: { in: ['OPEN', 'IN_PROGRESS', 'REOPENED'] },
        },
      }),
      this.prisma.supportTicket.count({
        where: {
          conferenceEditionId: editionId,
          status: 'WAITING_FOR_PARTICIPANT',
        },
      }),
      this.prisma.supportTicket.count({
        where: { conferenceEditionId: editionId, status: 'RESOLVED' },
      }),
      this.prisma.supportTicket.count({
        where: { conferenceEditionId: editionId, status: 'CLOSED' },
      }),
      this.prisma.supportTicket.count({
        where: {
          conferenceEditionId: editionId,
          priority: { in: ['HIGH', 'URGENT'] },
          status: { notIn: ['CLOSED', 'RESOLVED'] },
        },
      }),
    ]);

    return {
      totalTickets,
      openTickets,
      unassignedTickets,
      awaitingSupportTickets,
      awaitingParticipantTickets,
      resolvedTickets,
      closedTickets,
      highPriorityTickets,
    };
  }

  async listStaffMembers(authCtx: AuthorizationContext) {
    const editionId = authCtx.conferenceEditionId;

    const members = await this.prisma.conferenceMembership.findMany({
      where: {
        conferenceEditionId: editionId,
        status: 'ACTIVE',
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        membershipRoles: {
          include: {
            conferenceRole: { select: { name: true, code: true } },
          },
        },
      },
      orderBy: { user: { name: 'asc' } },
    });

    return members.map((m) => ({
      membershipId: m.id,
      userId: m.user.id,
      name: m.user.name,
      email: m.user.email,
      roles: m.membershipRoles.map((mr) => mr.conferenceRole.name),
    }));
  }

  async listAdminTickets(
    authCtx: AuthorizationContext,
    query: AdminTicketQuery
  ) {
    const where: Prisma.SupportTicketWhereInput = {
      conferenceEditionId: authCtx.conferenceEditionId,
    };

    if (query.status) {
      const statusUpper = query.status.toUpperCase();
      if (statusUpper === 'ACTIVE' || statusUpper === 'OPEN_GROUP') {
        where.status = { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_PARTICIPANT', 'REOPENED'] };
      } else if (statusUpper === 'RESOLVED_GROUP') {
        where.status = { in: ['RESOLVED', 'CLOSED'] };
      } else {
        where.status = statusUpper as SupportTicketStatusType;
      }
    }

    if (query.category) {
      where.category = query.category as any;
    }

    if (query.priority) {
      where.priority = query.priority.toUpperCase() as any;
    }

    if (query.assignedToMembershipId) {
      if (query.assignedToMembershipId === 'UNASSIGNED') {
        where.assignedToMembershipId = null;
      } else {
        where.assignedToMembershipId = query.assignedToMembershipId;
      }
    }

    if (query.search) {
      const search = query.search.trim();
      where.OR = [
        { subject: { contains: search, mode: 'insensitive' } },
        { ticketNumber: { contains: search, mode: 'insensitive' } },
        { membership: { user: { name: { contains: search, mode: 'insensitive' } } } },
        { membership: { user: { email: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [total, tickets] = await Promise.all([
      this.prisma.supportTicket.count({ where }),
      this.prisma.supportTicket.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          membership: {
            select: {
              id: true,
              registrationId: true,
              user: { select: { id: true, name: true, email: true, phone: true } },
            },
          },
          assignedTo: {
            select: {
              id: true,
              user: { select: { name: true, email: true } },
            },
          },
          session: {
            select: { id: true, title: true },
          },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              message: true,
              isInternal: true,
              createdAt: true,
              senderMembership: { select: { user: { select: { name: true } } } },
            },
          },
          _count: {
            select: {
              messages: true,
              attachments: true,
            },
          },
        },
      }),
    ]);

    const formatted = tickets.map((t) => ({
      id: t.id,
      ticketNumber: t.ticketNumber,
      subject: t.subject,
      description: t.description,
      category: t.category,
      priority: t.priority,
      status: t.status,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
      resolvedAt: t.resolvedAt,
      closedAt: t.closedAt,
      participant: {
        membershipId: t.membership.id,
        registrationId: t.membership.registrationId,
        name: t.membership.user.name,
        email: t.membership.user.email,
        phone: t.membership.user.phone,
      },
      assignedTo: t.assignedTo
        ? {
            membershipId: t.assignedTo.id,
            name: t.assignedTo.user.name,
            email: t.assignedTo.user.email,
          }
        : null,
      session: t.session,
      totalMessages: t._count.messages,
      totalAttachments: t._count.attachments,
      latestMessage: t.messages[0]
        ? {
            message: t.messages[0].message,
            isInternal: t.messages[0].isInternal,
            createdAt: t.messages[0].createdAt,
            senderName: t.messages[0].senderMembership.user.name,
          }
        : null,
    }));

    return {
      tickets: formatted,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getAdminTicketDetail(
    authCtx: AuthorizationContext,
    ticketId: string
  ) {
    const ticket = await this.prisma.supportTicket.findFirst({
      where: {
        id: ticketId,
        conferenceEditionId: authCtx.conferenceEditionId,
      },
      include: {
        membership: {
          select: {
            id: true,
            registrationId: true,
            membershipType: true,
            user: { select: { id: true, name: true, email: true, phone: true, avatarUrl: true } },
          },
        },
        assignedTo: {
          select: {
            id: true,
            user: { select: { id: true, name: true, email: true } },
          },
        },
        session: {
          select: { id: true, title: true, startTime: true, endTime: true, room: { select: { name: true } } },
        },
        attachments: {
          include: {
            uploadedBy: { select: { user: { select: { name: true } } } },
          },
          orderBy: { createdAt: 'asc' },
        },
        messages: {
          orderBy: { createdAt: 'asc' },
          include: {
            senderMembership: {
              select: {
                id: true,
                user: { select: { name: true, email: true, avatarUrl: true } },
              },
            },
            attachments: true,
          },
        },
        history: {
          orderBy: { createdAt: 'desc' },
          include: {
            actor: { select: { user: { select: { name: true } } } },
          },
        },
      },
    });

    if (!ticket) {
      throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');
    }

    return {
      id: ticket.id,
      ticketNumber: ticket.ticketNumber,
      subject: ticket.subject,
      description: ticket.description,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,
      resolvedAt: ticket.resolvedAt,
      closedAt: ticket.closedAt,
      participant: {
        membershipId: ticket.membership.id,
        registrationId: ticket.membership.registrationId,
        membershipType: ticket.membership.membershipType,
        name: ticket.membership.user.name,
        email: ticket.membership.user.email,
        phone: ticket.membership.user.phone,
        avatarUrl: ticket.membership.user.avatarUrl,
      },
      assignedTo: ticket.assignedTo
        ? {
            membershipId: ticket.assignedTo.id,
            name: ticket.assignedTo.user.name,
            email: ticket.assignedTo.user.email,
          }
        : null,
      session: ticket.session,
      attachments: ticket.attachments.map((a) => ({
        id: a.id,
        fileName: a.fileName,
        fileUrl: a.fileUrl,
        mimeType: a.mimeType,
        fileSize: a.fileSize,
        uploadedByName: a.uploadedBy.user.name,
        createdAt: a.createdAt,
      })),
      messages: ticket.messages.map((m) => ({
        id: m.id,
        message: m.message,
        isInternal: m.isInternal,
        createdAt: m.createdAt,
        senderMembershipId: m.senderMembershipId,
        senderName: m.senderMembership.user.name,
        senderEmail: m.senderMembership.user.email,
        senderAvatarUrl: m.senderMembership.user.avatarUrl,
        isParticipant: m.senderMembershipId === ticket.membershipId,
        attachments: m.attachments,
      })),
      history: ticket.history.map((h) => ({
        id: h.id,
        action: h.action,
        oldValue: h.oldValue,
        newValue: h.newValue,
        actorName: h.actor.user.name,
        createdAt: h.createdAt,
      })),
    };
  }

  async updateTicketAdmin(
    authCtx: AuthorizationContext,
    ticketId: string,
    input: UpdateTicketAdminInput
  ) {
    const actorMembershipId = authCtx.membershipId;
    if (!actorMembershipId) {
      throw new AppError('Admin membership is required', 403, 'FORBIDDEN');
    }

    const ticket = await this.prisma.supportTicket.findFirst({
      where: {
        id: ticketId,
        conferenceEditionId: authCtx.conferenceEditionId,
      },
    });

    if (!ticket) {
      throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');
    }

    return this.prisma.$transaction(async (tx) => {
      const dataToUpdate: Prisma.SupportTicketUpdateInput = {};

      if (input.status && input.status !== ticket.status) {
        dataToUpdate.status = input.status;
        if (input.status === 'RESOLVED') {
          dataToUpdate.resolvedAt = new Date();
        } else if (input.status === 'CLOSED') {
          dataToUpdate.closedAt = new Date();
        } else if (ticket.status === 'RESOLVED' || ticket.status === 'CLOSED') {
          dataToUpdate.resolvedAt = null;
          dataToUpdate.closedAt = null;
        }

        await tx.supportTicketHistory.create({
          data: {
            ticketId,
            actorMembershipId,
            action: 'STATUS_CHANGED',
            oldValue: ticket.status,
            newValue: input.status,
          },
        });
      }

      if (input.priority && input.priority !== ticket.priority) {
        dataToUpdate.priority = input.priority;
        await tx.supportTicketHistory.create({
          data: {
            ticketId,
            actorMembershipId,
            action: 'PRIORITY_CHANGED',
            oldValue: ticket.priority,
            newValue: input.priority,
          },
        });
      }

      if (input.category && input.category !== ticket.category) {
        dataToUpdate.category = input.category;
        await tx.supportTicketHistory.create({
          data: {
            ticketId,
            actorMembershipId,
            action: 'CATEGORY_CHANGED',
            oldValue: ticket.category,
            newValue: input.category,
          },
        });
      }

      const updated = await tx.supportTicket.update({
        where: { id: ticketId },
        data: dataToUpdate,
      });

      return updated;
    });
  }

  async assignTicket(
    authCtx: AuthorizationContext,
    ticketId: string,
    input: AssignTicketInput
  ) {
    const actorMembershipId = authCtx.membershipId;
    if (!actorMembershipId) {
      throw new AppError('Admin membership is required', 403, 'FORBIDDEN');
    }

    const ticket = await this.prisma.supportTicket.findFirst({
      where: {
        id: ticketId,
        conferenceEditionId: authCtx.conferenceEditionId,
      },
      include: {
        assignedTo: { select: { user: { select: { name: true } } } },
      },
    });

    if (!ticket) {
      throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');
    }

    let assigneeName = 'Unassigned';
    if (input.assignedToMembershipId) {
      const assignee = await this.prisma.conferenceMembership.findFirst({
        where: {
          id: input.assignedToMembershipId,
          conferenceEditionId: authCtx.conferenceEditionId,
        },
        include: { user: { select: { name: true } } },
      });
      if (!assignee) {
        throw new AppError('Assigned staff member not found in this conference edition', 404, 'ASSIGNEE_NOT_FOUND');
      }
      assigneeName = assignee.user.name;
    }

    return this.prisma.$transaction(async (tx) => {
      let newStatus = ticket.status;
      if (input.assignedToMembershipId && ticket.status === 'OPEN') {
        newStatus = 'ASSIGNED';
      }

      const updated = await tx.supportTicket.update({
        where: { id: ticketId },
        data: {
          assignedToMembershipId: input.assignedToMembershipId,
          status: newStatus,
        },
        include: {
          assignedTo: { select: { user: { select: { name: true, email: true } } } },
        },
      });

      await tx.supportTicketHistory.create({
        data: {
          ticketId,
          actorMembershipId,
          action: 'ASSIGNED',
          oldValue: ticket.assignedTo ? ticket.assignedTo.user.name : 'Unassigned',
          newValue: assigneeName,
        },
      });

      return updated;
    });
  }

  async addAdminMessage(
    authCtx: AuthorizationContext,
    ticketId: string,
    input: CreateMessageInput
  ) {
    const actorMembershipId = authCtx.membershipId;
    if (!actorMembershipId) {
      throw new AppError('Admin membership is required', 403, 'FORBIDDEN');
    }

    const ticket = await this.prisma.supportTicket.findFirst({
      where: {
        id: ticketId,
        conferenceEditionId: authCtx.conferenceEditionId,
      },
    });

    if (!ticket) {
      throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');
    }

    if (input.clientSubmissionId) {
      const existing = await this.prisma.supportMessage.findFirst({
        where: {
          ticketId,
          clientSubmissionId: input.clientSubmissionId,
        },
        include: {
          senderMembership: { select: { user: { select: { name: true } } } },
          attachments: true,
        },
      });
      if (existing) {
        return {
          id: existing.id,
          message: existing.message,
          isInternal: false,
          createdAt: existing.createdAt,
          senderName: existing.senderMembership.user.name,
          attachments: existing.attachments,
        };
      }
    }

    return this.prisma.$transaction(async (tx) => {
      let newStatus = ticket.status;
      if (ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED') {
        newStatus = 'WAITING_FOR_PARTICIPANT';
      }

      await tx.supportTicket.update({
        where: { id: ticketId },
        data: {
          status: newStatus,
          updatedAt: new Date(),
        },
      });

      const staff = await tx.conferenceMembership.findUnique({
        where: { id: actorMembershipId },
        include: { user: { select: { name: true } } },
      });
      const senderName = staff?.user.name ?? 'Support Staff';

      const message = await tx.supportMessage.create({
        data: {
          ticketId,
          senderMembershipId: actorMembershipId,
          message: input.message,
          isInternal: false,
          clientSubmissionId: input.clientSubmissionId ?? null,
        },
      });

      let attachments: any[] = [];
      if (input.attachment) {
        const att = await tx.supportAttachment.create({
          data: {
            ticketId,
            messageId: message.id,
            uploadedByMembershipId: actorMembershipId,
            fileName: input.attachment.fileName,
            fileUrl: input.attachment.fileUrl,
            mimeType: input.attachment.mimeType,
            fileSize: input.attachment.fileSize,
          },
        });
        attachments = [att];
      }

      await tx.supportTicketHistory.create({
        data: {
          ticketId,
          actorMembershipId,
          action: 'STAFF_REPLY',
          newValue: 'Support staff replied to ticket',
        },
      });

      if (this.notificationService) {
        const fullTicket = await tx.supportTicket.findUnique({
          where: { id: ticketId },
          include: { membership: { select: { userId: true } } },
        });
        if (fullTicket) {
          void this.notificationService.notifySupportTicketUpdate(
            {
              id: fullTicket.id,
              ticketNumber: fullTicket.ticketNumber,
              conferenceEditionId: fullTicket.conferenceEditionId,
              subject: fullTicket.subject,
              status: newStatus,
            },
            `New response from support staff: "${input.message.slice(0, 100)}"`,
            fullTicket.membership.userId
          ).catch(() => {});
        }
      }

      return {
        id: message.id,
        message: message.message,
        isInternal: false,
        createdAt: message.createdAt,
        senderName,
        ticketStatus: newStatus,
        attachments,
      };
    });
  }

  async addAdminInternalNote(
    authCtx: AuthorizationContext,
    ticketId: string,
    input: CreateInternalNoteInput
  ) {
    const actorMembershipId = authCtx.membershipId;
    if (!actorMembershipId) {
      throw new AppError('Admin membership is required', 403, 'FORBIDDEN');
    }

    const ticket = await this.prisma.supportTicket.findFirst({
      where: {
        id: ticketId,
        conferenceEditionId: authCtx.conferenceEditionId,
      },
    });

    if (!ticket) {
      throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');
    }

    return this.prisma.$transaction(async (tx) => {
      const staff = await tx.conferenceMembership.findUnique({
        where: { id: actorMembershipId },
        include: { user: { select: { name: true } } },
      });
      const senderName = staff?.user.name ?? 'Support Staff';

      const message = await tx.supportMessage.create({
        data: {
          ticketId,
          senderMembershipId: actorMembershipId,
          message: input.message,
          isInternal: true, // Internal note! Never exposed to participants!
        },
      });

      await tx.supportTicketHistory.create({
        data: {
          ticketId,
          actorMembershipId,
          action: 'INTERNAL_NOTE_ADDED',
          newValue: 'Internal support note added',
        },
      });

      return {
        id: message.id,
        message: message.message,
        isInternal: true,
        createdAt: message.createdAt,
        senderName,
      };
    });
  }
}
