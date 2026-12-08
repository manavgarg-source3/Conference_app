'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type {
  AdminTicketDetail,
  SupportStaffMember,
  SupportTicketStatus,
  SupportTicketPriority,
} from '../schemas/helpdesk-types';

interface Props {
  ticket: AdminTicketDetail;
  staff: SupportStaffMember[];
  canManage?: boolean;
  onUpdateStatus: (status: SupportTicketStatus) => Promise<unknown>;
  onUpdatePriority: (priority: SupportTicketPriority) => Promise<unknown>;
  onAssign: (membershipId: string | null) => Promise<unknown>;
  onReply: (message: string) => Promise<unknown>;
  onAddNote: (message: string) => Promise<unknown>;
}

export function TicketDetailView({
  ticket,
  staff,
  canManage = true,
  onUpdateStatus,
  onUpdatePriority,
  onAssign,
  onReply,
  onAddNote,
}: Props) {
  const [replyMessage, setReplyMessage] = useState('');
  const [internalNoteMessage, setInternalNoteMessage] = useState('');
  const [isReplying, setIsReplying] = useState(false);
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyMessage.trim()) return;
    setIsReplying(true);
    setActionError(null);
    try {
      await onReply(replyMessage.trim());
      setReplyMessage('');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to send reply');
    } finally {
      setIsReplying(false);
    }
  };

  const handleSendNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!internalNoteMessage.trim()) return;
    setIsAddingNote(true);
    setActionError(null);
    try {
      await onAddNote(internalNoteMessage.trim());
      setInternalNoteMessage('');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to add internal note');
    } finally {
      setIsAddingNote(false);
    }
  };

  return (
    <div>
      {/* Top Breadcrumb & Header */}
      <div style={{ marginBottom: '16px' }}>
        <Link
          href="/dashboard/helpdesk"
          style={{ fontSize: '0.85rem', color: '#2563eb', textDecoration: 'none', fontWeight: 500 }}
        >
          ← Back to Support Tickets
        </Link>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
          <div>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#2563eb', fontFamily: 'monospace' }}>
              {ticket.ticketNumber}
            </span>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: '#0f172a', margin: '4px 0 0 0' }}>
              {ticket.subject}
            </h1>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED' && (
              <button
                type="button"
                onClick={() => onUpdateStatus('RESOLVED')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '6px',
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  border: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ✓ Mark Resolved
              </button>
            )}
            {ticket.status !== 'CLOSED' && (
              <button
                type="button"
                onClick={() => onUpdateStatus('CLOSED')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '6px',
                  backgroundColor: '#f1f5f9',
                  color: '#475569',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Close Ticket
              </button>
            )}
          </div>
        </div>
      </div>

      {actionError && (
        <div
          style={{
            backgroundColor: '#fee2e2',
            color: '#991b1b',
            padding: '10px 14px',
            borderRadius: '6px',
            marginBottom: '16px',
            fontSize: '0.85rem',
          }}
        >
          {actionError}
        </div>
      )}

      {/* Main Grid: Left = Conversation & Actions, Right = Metadata & Controls */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '20px' }}>
        {/* Left Column: Conversation */}
        <div>
          {/* Messages Feed */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              padding: '16px',
              marginBottom: '20px',
            }}
          >
            <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#0f172a', marginBottom: '14px' }}>
              Conversation Thread ({ticket.messages.length})
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {ticket.messages.map((m) => (
                <div
                  key={m.id}
                  style={{
                    borderRadius: '8px',
                    padding: '12px 16px',
                    backgroundColor: m.isInternal ? '#fef3c7' : m.isParticipant ? '#f8fafc' : '#eff6ff',
                    border: `1px solid ${m.isInternal ? '#fde68a' : m.isParticipant ? '#e2e8f0' : '#bfdbfe'}`,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.85rem', color: '#0f172a' }}>
                        {m.senderName}
                      </span>
                      {m.isInternal ? (
                        <span
                          style={{
                            backgroundColor: '#d97706',
                            color: '#ffffff',
                            padding: '1px 6px',
                            borderRadius: '4px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                          }}
                        >
                          🔒 INTERNAL STAFF NOTE
                        </span>
                      ) : m.isParticipant ? (
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>👤 Participant</span>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: '#2563eb', fontWeight: 600 }}>💬 Support Staff</span>
                      )}
                    </div>
                    <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      {new Date(m.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#1e293b', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
                    {m.message}
                  </p>

                  {m.attachments && m.attachments.length > 0 && (
                    <div style={{ marginTop: '8px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {m.attachments.map((att) => (
                        <a
                          key={att.id}
                          href={att.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            fontSize: '0.75rem',
                            color: '#2563eb',
                            backgroundColor: '#ffffff',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            border: '1px solid #cbd5e1',
                            textDecoration: 'none',
                          }}
                        >
                          📎 {att.fileName} ({(att.fileSize / 1024).toFixed(1)} KB)
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Action Tabs: Reply vs Internal Note */}
          {canManage ? (
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              padding: '16px',
              marginBottom: '20px',
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              {/* Form 1: Public Reply */}
              <div>
                <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: '#0f172a', marginBottom: '8px' }}>
                  💬 Reply to Participant
                </h3>
                <form onSubmit={handleSendReply}>
                  <textarea
                    rows={4}
                    placeholder="Type your response to the participant..."
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      fontFamily: 'inherit',
                      resize: 'vertical',
                      boxSizing: 'border-box',
                    }}
                  />
                  <div style={{ marginTop: '8px', textAlign: 'right' }}>
                    <button
                      type="submit"
                      disabled={isReplying || !replyMessage.trim()}
                      style={{
                        padding: '6px 14px',
                        borderRadius: '6px',
                        backgroundColor: '#2563eb',
                        color: '#ffffff',
                        border: 'none',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        opacity: isReplying || !replyMessage.trim() ? 0.6 : 1,
                      }}
                    >
                      {isReplying ? 'Sending...' : 'Send Reply'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Form 2: Internal Note */}
              <div>
                <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: '#b45309', marginBottom: '8px' }}>
                  🔒 Add Internal Note (Staff Only)
                </h3>
                <form onSubmit={handleSendNote}>
                  <textarea
                    rows={4}
                    placeholder="Staff operational notes, internal diagnostics..."
                    value={internalNoteMessage}
                    onChange={(e) => setInternalNoteMessage(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid #fde68a',
                      backgroundColor: '#fffbeb',
                      fontSize: '0.85rem',
                      fontFamily: 'inherit',
                      resize: 'vertical',
                      boxSizing: 'border-box',
                    }}
                  />
                  <div style={{ marginTop: '8px', textAlign: 'right' }}>
                    <button
                      type="submit"
                      disabled={isAddingNote || !internalNoteMessage.trim()}
                      style={{
                        padding: '6px 14px',
                        borderRadius: '6px',
                        backgroundColor: '#d97706',
                        color: '#ffffff',
                        border: 'none',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        opacity: isAddingNote || !internalNoteMessage.trim() ? 0.6 : 1,
                      }}
                    >
                      {isAddingNote ? 'Saving...' : 'Save Internal Note'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
          ) : (
            <div
              style={{
                backgroundColor: '#f8fafc',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                padding: '12px 16px',
                marginBottom: '20px',
                fontSize: '0.82rem',
                color: '#475569',
              }}
            >
              Read-only access: <code>helpdesk.ticket.manage</code> permission is required to reply, add internal notes, or change ticket status.
            </div>
          )}

          {/* Audit History Timeline */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              padding: '16px',
            }}
          >
            <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: '#0f172a', marginBottom: '10px' }}>
              Audit History ({ticket.history.length})
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {ticket.history.map((h) => (
                <div
                  key={h.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.8rem',
                    color: '#475569',
                    borderBottom: '1px solid #f1f5f9',
                    paddingBottom: '6px',
                  }}
                >
                  <div>
                    <span style={{ fontWeight: 600, color: '#0f172a' }}>{h.actorName}</span>: {h.action}{' '}
                    {h.newValue && <span style={{ color: '#64748b' }}>({h.newValue})</span>}
                  </div>
                  <span style={{ color: '#94a3b8', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                    {new Date(h.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Ticket Controls & Metadata */}
        <div>
          {/* Controls Panel */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              padding: '16px',
              marginBottom: '16px',
            }}
          >
            <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: '#0f172a', marginBottom: '12px' }}>
              Ticket Controls
            </h3>

            {/* Status Select */}
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                Status
              </label>
              <select
                disabled={!canManage}
                value={ticket.status}
                onChange={(e) => onUpdateStatus(e.target.value as SupportTicketStatus)}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.85rem',
                }}
              >
                <option value="OPEN">Open</option>
                <option value="ASSIGNED">Assigned</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="WAITING_FOR_PARTICIPANT">Waiting for Participant</option>
                <option value="RESOLVED">Resolved</option>
                <option value="CLOSED">Closed</option>
                <option value="REOPENED">Reopened</option>
              </select>
            </div>

            {/* Priority Select */}
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                Priority
              </label>
              <select
                disabled={!canManage}
                value={ticket.priority}
                onChange={(e) => onUpdatePriority(e.target.value as SupportTicketPriority)}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.85rem',
                }}
              >
                <option value="LOW">Low</option>
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            {/* Staff Assignment */}
            <div style={{ marginBottom: '8px' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                Assign Staff Member
              </label>
              <select
                disabled={!canManage}
                value={ticket.assignedTo?.membershipId || ''}
                onChange={(e) => onAssign(e.target.value || null)}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.85rem',
                }}
              >
                <option value="">Unassigned</option>
                {staff.map((s) => (
                  <option key={s.membershipId} value={s.membershipId}>
                    {s.name} ({s.roles.join(', ') || 'Staff'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Participant Info Panel */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              padding: '16px',
            }}
          >
            <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: '#0f172a', marginBottom: '12px' }}>
              Participant Information
            </h3>
            <div style={{ fontSize: '0.8rem', lineHeight: '1.6', color: '#475569' }}>
              <div>
                <strong>Name:</strong> {ticket.participant.name}
              </div>
              <div>
                <strong>Email:</strong> {ticket.participant.email}
              </div>
              <div>
                <strong>Reg ID:</strong> {ticket.participant.registrationId}
              </div>
              <div>
                <strong>Membership:</strong> {ticket.participant.membershipType}
              </div>
              {ticket.participant.phone && (
                <div>
                  <strong>Phone:</strong> {ticket.participant.phone}
                </div>
              )}
              {ticket.session && (
                <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
                  <strong>Linked Session:</strong>
                  <div>{ticket.session.title}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

