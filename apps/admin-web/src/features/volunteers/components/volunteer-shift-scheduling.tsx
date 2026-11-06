'use client';

import { useState, type FormEvent } from 'react';
import { Plus, UserPlus, AlertCircle, Clock, MapPin, X } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { VolunteerDuty, VolunteerProfile, VolunteerShift } from '../api/volunteer-types';

interface VolunteerShiftSchedulingProps {
  shifts: VolunteerShift[];
  duties: VolunteerDuty[];
  volunteers: VolunteerProfile[];
  timezone: string;
  loading?: boolean;
  canManage?: boolean;
  onCreateShift: (data: {
    dutyId: string;
    startTime: string;
    endTime: string;
    timezone: string;
    requiredVolunteerCount: number;
    locationDetails?: string;
  }) => Promise<void>;
  onAssignVolunteer: (shiftId: string, volunteerProfileId: string, overrideCapacity: boolean) => Promise<void>;
  onCancelAssignment: (shiftId: string, assignmentId: string) => Promise<void>;
}

export function VolunteerShiftScheduling({
  shifts,
  duties,
  volunteers,
  timezone,
  loading,
  canManage,
  onCreateShift,
  onAssignVolunteer,
  onCancelAssignment,
}: VolunteerShiftSchedulingProps) {
  const [showCreateShift, setShowCreateShift] = useState(false);
  const [assigningShift, setAssigningShift] = useState<VolunteerShift | null>(null);

  // Create shift form
  const [dutyId, setDutyId] = useState('');
  const [startDateTime, setStartDateTime] = useState('');
  const [endDateTime, setEndDateTime] = useState('');
  const [reqCount, setReqCount] = useState(1);
  const [locationDetails, setLocationDetails] = useState('');

  // Assign form
  const [selectedVolunteer, setSelectedVolunteer] = useState('');
  const [overrideCapacity, setOverrideCapacity] = useState(false);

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

  async function handleCreateShiftSubmit(e: FormEvent) {
    e.preventDefault();
    if (!dutyId || !startDateTime || !endDateTime) {
      setError('Please fill in all required shift fields.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onCreateShift({
        dutyId,
        startTime: new Date(startDateTime).toISOString(),
        endTime: new Date(endDateTime).toISOString(),
        timezone,
        requiredVolunteerCount: reqCount,
        locationDetails: locationDetails.trim() || undefined,
      });
      setShowCreateShift(false);
      setDutyId('');
      setStartDateTime('');
      setEndDateTime('');
      setLocationDetails('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule shift.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAssignSubmit(e: FormEvent) {
    e.preventDefault();
    if (!assigningShift || !selectedVolunteer) return;
    setError('');
    setSubmitting(true);
    try {
      await onAssignVolunteer(assigningShift.id, selectedVolunteer, overrideCapacity);
      setAssigningShift(null);
      setSelectedVolunteer('');
      setOverrideCapacity(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign volunteer.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2>Shift Scheduling & Allocation</h2>
          <p className="muted">Manage time slots, volunteer staffing levels, and conflict-free allocations.</p>
        </div>
        {canManage && (
          <button className="button button--primary" onClick={() => setShowCreateShift(true)}>
            <Plus size={16} /> Schedule Shift
          </button>
        )}
      </div>

      {error && <Card role="alert" className="transport-alert">{error}</Card>}

      {loading ? (
        <div className="transport-state">Loading scheduled shifts...</div>
      ) : shifts.length === 0 ? (
        <Card className="empty-module">
          <Clock size={32} />
          <h3>No shifts scheduled yet</h3>
          <p className="muted">Create duty shifts to start assigning volunteers.</p>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {shifts.map((shift) => {
            const isFull = shift.assignments.length >= shift.requiredVolunteerCount;
            return (
              <Card key={shift.id} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <h3 style={{ margin: 0 }}>{shift.duty.name}</h3>
                      <span className={`badge priority-${shift.duty.priority.toLowerCase()}`}>
                        {shift.duty.priority}
                      </span>
                      <span className={`status-badge status-${shift.status.toLowerCase()}`}>
                        {shift.status}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '6px', fontSize: '13px' }} className="muted">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={14} /> {formatTime(shift.startTime)} – {formatTime(shift.endTime)}
                      </span>
                      {(shift.venue?.name || shift.locationDetails) && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <MapPin size={14} /> {shift.venue?.name ?? 'Main Venue'}{shift.room?.name ? ` (${shift.room.name})` : ''} {shift.locationDetails ? `• ${shift.locationDetails}` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: isFull ? 'var(--color-success, #16a34a)' : 'var(--color-warning, #d97706)' }}>
                      {shift.assignments.length} / {shift.requiredVolunteerCount} Assigned
                    </span>
                    {canManage && (
                      <div style={{ marginTop: '6px' }}>
                        <button
                          className="button button--secondary button--sm"
                          onClick={() => {
                            setAssigningShift(shift);
                            setError('');
                          }}
                        >
                          <UserPlus size={14} /> Assign
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Assigned Volunteers list */}
                {shift.assignments.length > 0 && (
                  <div style={{ marginTop: '8px', borderTop: '1px solid var(--color-border, #e5e7eb)', paddingTop: '8px' }}>
                    <h5 style={{ margin: '0 0 6px 0', fontSize: '12px', textTransform: 'uppercase' }} className="muted">
                      Allocated Volunteers
                    </h5>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {shift.assignments.map((assignment) => (
                        <div
                          key={assignment.id}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: 'var(--color-bg-muted, #f3f4f6)',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '13px',
                          }}
                        >
                          <span><strong>{assignment.volunteer.membership.user.name}</strong></span>
                          <span className={`status-badge status-${assignment.status.toLowerCase()}`} style={{ fontSize: '11px', padding: '1px 4px' }}>
                            {assignment.status}
                          </span>
                          {assignment.isCapacityOverride && (
                            <small className="muted">(Override)</small>
                          )}
                          {canManage && (
                            <button
                              title="Cancel assignment"
                              onClick={() => onCancelAssignment(shift.id, assignment.id)}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#ef4444' }}
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Schedule Shift Modal */}
      {showCreateShift && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <Card className="modal-content" style={{ maxWidth: '500px', width: '100%' }}>
            <h3>Schedule Volunteer Shift</h3>
            <form onSubmit={handleCreateShiftSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
              <div>
                <label htmlFor="shift-duty">Duty *</label>
                <select
                  id="shift-duty"
                  required
                  value={dutyId}
                  onChange={(e) => setDutyId(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                >
                  <option value="">Select a duty...</option>
                  {duties.map((d) => (
                    <option key={d.id} value={d.id}>{d.name} ({d.priority})</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label htmlFor="shift-start">Start Date & Time *</label>
                  <input
                    id="shift-start"
                    type="datetime-local"
                    required
                    value={startDateTime}
                    onChange={(e) => setStartDateTime(e.target.value)}
                    style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                  />
                </div>
                <div>
                  <label htmlFor="shift-end">End Date & Time *</label>
                  <input
                    id="shift-end"
                    type="datetime-local"
                    required
                    value={endDateTime}
                    onChange={(e) => setEndDateTime(e.target.value)}
                    style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="shift-req-count">Volunteers Needed</label>
                <input
                  id="shift-req-count"
                  type="number"
                  min={1}
                  max={50}
                  value={reqCount}
                  onChange={(e) => setReqCount(Number(e.target.value))}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                />
              </div>

              <div>
                <label htmlFor="shift-location-details">Location & Instructions</label>
                <input
                  id="shift-location-details"
                  type="text"
                  placeholder="e.g. Desk B near West Entrance"
                  value={locationDetails}
                  onChange={(e) => setLocationDetails(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                />
              </div>

              <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                <button type="button" className="button button--secondary" onClick={() => setShowCreateShift(false)}>
                  Cancel
                </button>
                <button type="submit" className="button button--primary" disabled={submitting}>
                  {submitting ? 'Scheduling...' : 'Schedule Shift'}
                </button>
              </footer>
            </form>
          </Card>
        </div>
      )}

      {/* Assign Volunteer Modal */}
      {assigningShift && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <Card className="modal-content" style={{ maxWidth: '480px', width: '100%' }}>
            <h3>Assign Volunteer to Shift</h3>
            <p className="muted" style={{ margin: '4px 0 12px 0' }}>
              {assigningShift.duty.name} ({formatTime(assigningShift.startTime)} – {formatTime(assigningShift.endTime)})
            </p>

            {assigningShift.assignments.length >= assigningShift.requiredVolunteerCount && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px', background: '#fef3c7', color: '#92400e', borderRadius: '4px', marginBottom: '12px', fontSize: '13px' }}>
                <AlertCircle size={16} /> This shift has reached required capacity ({assigningShift.assignments.length}/{assigningShift.requiredVolunteerCount}).
              </div>
            )}

            <form onSubmit={handleAssignSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label htmlFor="assign-vol">Select Volunteer *</label>
                <select
                  id="assign-vol"
                  required
                  value={selectedVolunteer}
                  onChange={(e) => setSelectedVolunteer(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                >
                  <option value="">Choose an active volunteer...</option>
                  {volunteers
                    .filter((v) => v.status === 'ACTIVE')
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.membership.user.name} ({v.membership.registrationId})
                      </option>
                    ))}
                </select>
              </div>

              {assigningShift.assignments.length >= assigningShift.requiredVolunteerCount && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={overrideCapacity}
                    onChange={(e) => setOverrideCapacity(e.target.checked)}
                  />
                  <span>Explicit authorized capacity override</span>
                </label>
              )}

              <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                <button type="button" className="button button--secondary" onClick={() => setAssigningShift(null)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button button--primary"
                  disabled={submitting || (assigningShift.assignments.length >= assigningShift.requiredVolunteerCount && !overrideCapacity)}
                >
                  {submitting ? 'Assigning...' : 'Confirm Assignment'}
                </button>
              </footer>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}

