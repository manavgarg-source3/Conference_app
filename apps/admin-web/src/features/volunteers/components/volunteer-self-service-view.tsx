'use client';

import { useState } from 'react';
import { CheckCircle2, XCircle, Clock, MapPin, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { SelfVolunteerData } from '../api/volunteer-types';

interface VolunteerSelfServiceViewProps {
  data: SelfVolunteerData;
  timezone: string;
  loading?: boolean;
  onRespond: (assignmentId: string, status: 'CONFIRMED' | 'DECLINED', reason?: string) => Promise<void>;
}

export function VolunteerSelfServiceView({
  data,
  timezone,
  loading,
  onRespond,
}: VolunteerSelfServiceViewProps) {
  const [decliningId, setDecliningId] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function formatTime(iso: string) {
    try {
      return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: timezone || 'UTC',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  async function handleConfirm(assignmentId: string) {
    setError('');
    setSubmitting(true);
    try {
      await onRespond(assignmentId, 'CONFIRMED');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Confirmation failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeclineSubmit() {
    if (!decliningId) return;
    setError('');
    setSubmitting(true);
    try {
      await onRespond(decliningId, 'DECLINED', declineReason.trim() || undefined);
      setDecliningId(null);
      setDeclineReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to decline shift.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="transport-state">Loading your volunteer schedule...</div>;
  }

  if (!data.isVolunteer || !data.profile) {
    return (
      <Card className="empty-module">
        <ShieldCheck size={32} />
        <h3>You are not registered as a volunteer</h3>
        <p className="muted">Contact your conference organizers to get assigned to operational teams.</p>
      </Card>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} data-testid="volunteer-self-service-view">
      {error && <Card role="alert" className="transport-alert">{error}</Card>}

      {/* Profile & Teams Header */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
        <Card>
          <h3>My Volunteer Status</h3>
          <p style={{ marginTop: '4px' }}>
            Status: <span className={`status-badge status-${data.profile.status.toLowerCase()}`}>{data.profile.status}</span>
          </p>
          <h4 style={{ marginTop: '12px' }}>Registered Skills</h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
            {data.profile.skills?.map((sk) => (
              <span key={sk} className="filter-badge">{sk}</span>
            )) || <span className="muted">None</span>}
          </div>
        </Card>

        <Card>
          <h3>My Assigned Teams</h3>
          {data.teams.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
              {data.teams.map((t) => (
                <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span><strong>{t.name}</strong> ({t.code})</span>
                  <span className="badge badge--secondary">{t.role}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted" style={{ marginTop: '8px' }}>No specific team assigned yet.</p>
          )}
        </Card>
      </div>

      {/* Shift Roster */}
      <div>
        <h3>My Shift Schedule & Duties</h3>
        <p className="muted" style={{ marginBottom: '12px' }}>
          Please review and confirm your availability for each assigned shift.
        </p>

        {data.assignments.length === 0 ? (
          <Card className="empty-module">
            <Clock size={32} />
            <p>You have no scheduled shifts at this time.</p>
          </Card>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {data.assignments.map((a) => (
              <Card key={a.id} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <h4 style={{ margin: 0 }}>{a.shift.dutyName}</h4>
                      <span className={`badge priority-${a.shift.priority.toLowerCase()}`}>
                        {a.shift.priority}
                      </span>
                      <span className={`status-badge status-${a.status.toLowerCase()}`}>
                        {a.status}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '6px', fontSize: '13px' }} className="muted">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={14} /> {formatTime(a.shift.startTime)} – {formatTime(a.shift.endTime)}
                      </span>
                      {(a.shift.venueName || a.shift.locationDetails) && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <MapPin size={14} /> {a.shift.venueName ?? 'Main Venue'}{a.shift.roomName ? ` (${a.shift.roomName})` : ''} {a.shift.locationDetails ? `• ${a.shift.locationDetails}` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    {a.status === 'ASSIGNED' && (
                      <>
                        <button
                          className="button button--primary button--sm"
                          disabled={submitting}
                          onClick={() => handleConfirm(a.id)}
                        >
                          <CheckCircle2 size={14} /> Confirm
                        </button>
                        <button
                          className="button button--secondary button--sm"
                          disabled={submitting}
                          onClick={() => setDecliningId(a.id)}
                        >
                          <XCircle size={14} /> Decline
                        </button>
                      </>
                    )}
                    {a.status === 'CONFIRMED' && (
                      <span style={{ color: 'var(--color-success, #16a34a)', fontSize: '13px', fontWeight: 600 }}>
                        ✓ Confirmed
                      </span>
                    )}
                  </div>
                </div>

                {/* Shift Attendance status if available */}
                {a.attendance && (
                  <div style={{ marginTop: '8px', fontSize: '13px', background: 'var(--color-bg-muted, #f3f4f6)', padding: '6px 10px', borderRadius: '4px' }}>
                    Shift Attendance: <strong>{a.attendance.status}</strong> (Checked in: {formatTime(a.attendance.checkInTime)})
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Decline Reason Modal */}
      {decliningId && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <Card className="modal-content" style={{ maxWidth: '440px', width: '100%' }}>
            <h3>Decline Volunteer Shift</h3>
            <p className="muted" style={{ margin: '4px 0 12px 0' }}>
              Please let operations know why you are unable to fulfill this shift.
            </p>
            <textarea
              rows={3}
              placeholder="e.g. Schedule conflict with another commitment"
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              style={{ width: '100%', padding: '8px', marginBottom: '12px' }}
            />
            <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setDecliningId(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button--primary"
                onClick={handleDeclineSubmit}
                disabled={submitting}
              >
                {submitting ? 'Declining...' : 'Decline Shift'}
              </button>
            </footer>
          </Card>
        </div>
      )}
    </div>
  );
}

