'use client';

import { useState } from 'react';
import { Clock, Edit } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { VolunteerShift, VolunteerShiftAttendanceStatus } from '../api/volunteer-types';

interface VolunteerAttendanceViewProps {
  shifts: VolunteerShift[];
  timezone: string;
  loading?: boolean;
  canManage?: boolean;
  onCheckIn: (shiftId: string, assignmentId: string) => Promise<void>;
  onCheckOut: (shiftId: string, assignmentId: string) => Promise<void>;
  onCorrectAttendance: (attendanceId: string, status: VolunteerShiftAttendanceStatus, reason: string) => Promise<void>;
}

export function VolunteerAttendanceView({
  shifts,
  timezone,
  loading,
  canManage,
  onCheckIn,
  onCheckOut,
  onCorrectAttendance,
}: VolunteerAttendanceViewProps) {
  const [correctingAttendanceId, setCorrectingAttendanceId] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState<VolunteerShiftAttendanceStatus>('PRESENT');
  const [correctionReason, setCorrectionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function formatTime(iso?: string | null) {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: timezone || 'UTC',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  async function handleCorrectionSubmit() {
    if (!correctingAttendanceId || !correctionReason.trim()) {
      setError('Please provide a correction reason.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onCorrectAttendance(correctingAttendanceId, newStatus, correctionReason);
      setCorrectingAttendanceId(null);
      setCorrectionReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Correction failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <h2>Volunteer Shift Attendance</h2>
        <p className="muted">Record check-ins, check-outs, and operational attendance corrections for scheduled shifts.</p>
      </div>

      {error && <Card role="alert" className="transport-alert">{error}</Card>}

      {loading ? (
        <div className="transport-state">Loading attendance records...</div>
      ) : shifts.length === 0 ? (
        <Card className="empty-module">
          <Clock size={32} />
          <h3>No shifts to track</h3>
          <p className="muted">Assigned volunteer shifts will appear here for check-in.</p>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {shifts.map((shift) => (
            <Card key={shift.id} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h3 style={{ margin: 0 }}>{shift.duty.name}</h3>
                  <small className="muted">
                    {formatTime(shift.startTime)} – {formatTime(shift.endTime)} • {shift.venue?.name ?? 'Main Venue'}
                  </small>
                </div>
                <span className="muted">{shift.assignments.length} assigned</span>
              </div>

              {shift.assignments.length === 0 ? (
                <p className="muted" style={{ fontSize: '13px' }}>No volunteers assigned to this shift.</p>
              ) : (
                <div className="transport-table-wrap">
                  <table className="transport-table">
                    <thead>
                      <tr>
                        <th>Volunteer</th>
                        <th>Registration</th>
                        <th>Attendance</th>
                        <th>Check-in</th>
                        <th>Check-out</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shift.assignments.map((assignment) => {
                        const att = assignment.attendance;
                        return (
                          <tr key={assignment.id}>
                            <td>
                              <strong>{assignment.volunteer.membership.user.name}</strong>
                            </td>
                            <td>{assignment.volunteer.membership.registrationId}</td>
                            <td>
                              {att ? (
                                <span className={`badge attendance-${att.status.toLowerCase()}`}>
                                  {att.status}
                                </span>
                              ) : (
                                <span className="muted">Not Checked In</span>
                              )}
                            </td>
                            <td>{formatTime(att?.checkInTime)}</td>
                            <td>{formatTime(att?.checkOutTime)}</td>
                            <td className="transport-actions">
                              {canManage && (
                                <>
                                  {!att ? (
                                    <button
                                      className="button button--secondary button--sm"
                                      onClick={() => onCheckIn(shift.id, assignment.id)}
                                    >
                                      Check In
                                    </button>
                                  ) : (
                                    <>
                                      {!att.checkOutTime && (
                                        <button
                                          className="button button--secondary button--sm"
                                          onClick={() => onCheckOut(shift.id, assignment.id)}
                                        >
                                          Check Out
                                        </button>
                                      )}
                                      <button
                                        className="button button--secondary button--sm"
                                        title="Correct Attendance"
                                        onClick={() => {
                                          setCorrectingAttendanceId(att.id);
                                          setNewStatus(att.status);
                                          setCorrectionReason('');
                                        }}
                                      >
                                        <Edit size={14} /> Correct
                                      </button>
                                    </>
                                  )}
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Attendance Correction Modal */}
      {correctingAttendanceId && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <Card className="modal-content" style={{ maxWidth: '440px', width: '100%' }}>
            <h3>Correct Attendance Record</h3>
            <p className="muted" style={{ margin: '4px 0 12px 0' }}>
              Manual corrections are audited with an operator log.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label htmlFor="corr-status">Updated Status *</label>
                <select
                  id="corr-status"
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as VolunteerShiftAttendanceStatus)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                >
                  <option value="PRESENT">PRESENT</option>
                  <option value="LATE">LATE</option>
                  <option value="EXCUSED">EXCUSED</option>
                  <option value="ABSENT">ABSENT</option>
                </select>
              </div>

              <div>
                <label htmlFor="corr-reason">Reason for Correction *</label>
                <textarea
                  id="corr-reason"
                  rows={3}
                  required
                  placeholder="e.g. Arrived on time but system scanner was temporarily offline"
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                />
              </div>

              <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => setCorrectingAttendanceId(null)}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="button button--primary"
                  onClick={handleCorrectionSubmit}
                  disabled={submitting || !correctionReason.trim()}
                >
                  {submitting ? 'Saving...' : 'Save Correction'}
                </button>
              </footer>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

