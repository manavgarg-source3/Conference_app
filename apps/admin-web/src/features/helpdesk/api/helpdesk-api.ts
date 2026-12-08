import { apiRequest } from '@/lib/api/client';
import type {
  AdminTicketFilters,
  AdminTicketPage,
  AdminTicketDetail,
  AdminTicketSummary,
  SupportMetrics,
  SupportStaffMember,
  SupportMessage,
  SupportTicketStatus,
  SupportTicketPriority,
  SupportTicketCategory,
} from '../schemas/helpdesk-types';

const base = (editionId: string) => `/admin/conferences/${encodeURIComponent(editionId)}/helpdesk`;
const auth = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });

export const helpdeskAdminApi = {
  getMetrics(accessToken: string, editionId: string, signal?: AbortSignal) {
    return apiRequest<{ metrics: SupportMetrics }>(`${base(editionId)}/metrics`, {
      headers: auth(accessToken),
      signal,
    }).then((res) => res.metrics);
  },

  listStaff(accessToken: string, editionId: string, signal?: AbortSignal) {
    return apiRequest<{ staff: SupportStaffMember[] }>(`${base(editionId)}/staff`, {
      headers: auth(accessToken),
      signal,
    }).then((res) => res.staff);
  },

  listTickets(accessToken: string, editionId: string, filters: AdminTicketFilters, signal?: AbortSignal) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== '') {
        params.set(key, String(value));
      }
    }
    return apiRequest<AdminTicketPage>(`${base(editionId)}/tickets?${params.toString()}`, {
      headers: auth(accessToken),
      signal,
    });
  },

  getTicket(accessToken: string, editionId: string, ticketId: string, signal?: AbortSignal) {
    return apiRequest<{ ticket: AdminTicketDetail }>(`${base(editionId)}/tickets/${encodeURIComponent(ticketId)}`, {
      headers: auth(accessToken),
      signal,
    }).then((res) => res.ticket);
  },

  updateTicket(
    accessToken: string,
    editionId: string,
    ticketId: string,
    input: { status?: SupportTicketStatus; priority?: SupportTicketPriority; category?: SupportTicketCategory }
  ) {
    return apiRequest<{ ticket: AdminTicketSummary }>(`${base(editionId)}/tickets/${encodeURIComponent(ticketId)}`, {
      method: 'PATCH',
      headers: auth(accessToken),
      body: JSON.stringify(input),
    }).then((res) => res.ticket);
  },

  assignTicket(
    accessToken: string,
    editionId: string,
    ticketId: string,
    assignedToMembershipId: string | null
  ) {
    return apiRequest<{ ticket: AdminTicketSummary }>(
      `${base(editionId)}/tickets/${encodeURIComponent(ticketId)}/assign`,
      {
        method: 'POST',
        headers: auth(accessToken),
        body: JSON.stringify({ assignedToMembershipId }),
      }
    ).then((res) => res.ticket);
  },

  replyToParticipant(
    accessToken: string,
    editionId: string,
    ticketId: string,
    message: string
  ) {
    return apiRequest<{ message: SupportMessage }>(
      `${base(editionId)}/tickets/${encodeURIComponent(ticketId)}/messages`,
      {
        method: 'POST',
        headers: auth(accessToken),
        body: JSON.stringify({ message }),
      }
    ).then((res) => res.message);
  },

  addInternalNote(
    accessToken: string,
    editionId: string,
    ticketId: string,
    message: string
  ) {
    return apiRequest<{ note: SupportMessage }>(
      `${base(editionId)}/tickets/${encodeURIComponent(ticketId)}/notes`,
      {
        method: 'POST',
        headers: auth(accessToken),
        body: JSON.stringify({ message }),
      }
    ).then((res) => res.note);
  },
};
