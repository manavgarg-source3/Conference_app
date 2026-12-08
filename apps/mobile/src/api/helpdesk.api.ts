import { apiClient } from '../services/api-client.service';
import type {
  SupportTicketSummary,
  SupportTicketDetail,
  SupportMessage,
  CreateTicketPayload,
  CreateMessagePayload,
  TicketListResponse,
} from '../types/helpdesk';

export interface HelpdeskApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  requestId?: string;
}

export const helpdeskApi = {
  /**
   * List tickets for current participant
   */
  async listTickets(
    conferenceEditionId: string,
    params?: { status?: string; category?: string; search?: string; page?: number; limit?: number }
  ): Promise<TicketListResponse> {
    const res = await apiClient.get<HelpdeskApiResponse<TicketListResponse>>(
      `/api/v1/conferences/${conferenceEditionId}/helpdesk/tickets`,
      { params }
    );
    return res.data.data;
  },

  /**
   * Get ticket details and conversation thread
   */
  async getTicketDetail(
    conferenceEditionId: string,
    ticketId: string
  ): Promise<SupportTicketDetail> {
    const res = await apiClient.get<HelpdeskApiResponse<{ ticket: SupportTicketDetail }>>(
      `/api/v1/conferences/${conferenceEditionId}/helpdesk/tickets/${ticketId}`
    );
    return res.data.data.ticket;
  },

  /**
   * Create a new support ticket
   */
  async createTicket(
    conferenceEditionId: string,
    payload: CreateTicketPayload
  ): Promise<SupportTicketSummary> {
    const res = await apiClient.post<HelpdeskApiResponse<{ ticket: SupportTicketSummary }>>(
      `/api/v1/conferences/${conferenceEditionId}/helpdesk/tickets`,
      payload
    );
    return res.data.data.ticket;
  },

  /**
   * Reply to a ticket
   */
  async replyTicket(
    conferenceEditionId: string,
    ticketId: string,
    payload: CreateMessagePayload
  ): Promise<SupportMessage & { ticketStatus?: string }> {
    const res = await apiClient.post<HelpdeskApiResponse<{ message: SupportMessage & { ticketStatus?: string } }>>(
      `/api/v1/conferences/${conferenceEditionId}/helpdesk/tickets/${ticketId}/messages`,
      payload
    );
    return res.data.data.message;
  },

  /**
   * Close a ticket
   */
  async closeTicket(
    conferenceEditionId: string,
    ticketId: string
  ): Promise<SupportTicketSummary> {
    const res = await apiClient.post<HelpdeskApiResponse<{ ticket: SupportTicketSummary }>>(
      `/api/v1/conferences/${conferenceEditionId}/helpdesk/tickets/${ticketId}/close`
    );
    return res.data.data.ticket;
  },

  /**
   * Reopen a ticket
   */
  async reopenTicket(
    conferenceEditionId: string,
    ticketId: string
  ): Promise<SupportTicketSummary> {
    const res = await apiClient.post<HelpdeskApiResponse<{ ticket: SupportTicketSummary }>>(
      `/api/v1/conferences/${conferenceEditionId}/helpdesk/tickets/${ticketId}/reopen`
    );
    return res.data.data.ticket;
  },
};
