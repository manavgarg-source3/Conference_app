'use client';

import { useState, type FormEvent } from 'react';
import { Card } from '@/components/ui/card';

interface EligibleMember {
  id: string;
  registrationId: string;
  user: { id: string; name: string; email: string };
}

interface VolunteerCreateDialogProps {
  eligibleMembers: EligibleMember[];
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    membershipId: string;
    skills: string[];
    languages: string[];
    preferredDutyAreas: string[];
    availabilityNotes?: string | null;
    emergencyContactName?: string | null;
    emergencyContactPhone?: string | null;
    adminNotes?: string | null;
  }) => Promise<void>;
}

export function VolunteerCreateDialog({
  eligibleMembers,
  isOpen,
  onClose,
  onSubmit,
}: VolunteerCreateDialogProps) {
  const [membershipId, setMembershipId] = useState('');
  const [skills, setSkills] = useState('');
  const [languages, setLanguages] = useState('English');
  const [dutyAreas, setDutyAreas] = useState('');
  const [availability, setAvailability] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!membershipId) {
      setError('Please select an active conference member.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({
        membershipId,
        skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
        languages: languages.split(',').map((s) => s.trim()).filter(Boolean),
        preferredDutyAreas: dutyAreas.split(',').map((s) => s.trim()).filter(Boolean),
        availabilityNotes: availability.trim() || null,
        emergencyContactName: emergencyName.trim() || null,
        emergencyContactPhone: emergencyPhone.trim() || null,
        adminNotes: adminNotes.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign volunteer.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="create-volunteer-title">
      <Card className="modal-content" style={{ maxWidth: '600px', width: '100%' }}>
        <header style={{ marginBottom: '16px' }}>
          <h2 id="create-volunteer-title">Assign Volunteer</h2>
          <p className="muted">Appoint an existing active conference member to the volunteer team.</p>
        </header>

        {error && <div role="alert" className="transport-alert" style={{ marginBottom: '16px' }}>{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label htmlFor="volunteer-member-select"><strong>Conference Member *</strong></label>
            <select
              id="volunteer-member-select"
              value={membershipId}
              onChange={(e) => setMembershipId(e.target.value)}
              required
              style={{ width: '100%', padding: '8px', marginTop: '4px' }}
            >
              <option value="">Select an eligible member...</option>
              {eligibleMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.user.name} ({m.user.email}) — {m.registrationId}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="volunteer-skills">Skills (comma-separated)</label>
            <input
              id="volunteer-skills"
              type="text"
              placeholder="e.g. Registration, First Aid, Audio/Visual, Help Desk"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              style={{ width: '100%', padding: '8px', marginTop: '4px' }}
            />
          </div>

          <div>
            <label htmlFor="volunteer-languages">Languages (comma-separated)</label>
            <input
              id="volunteer-languages"
              type="text"
              placeholder="e.g. English, Hindi, Spanish"
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
              style={{ width: '100%', padding: '8px', marginTop: '4px' }}
            />
          </div>

          <div>
            <label htmlFor="volunteer-duty-areas">Preferred Duty Areas (comma-separated)</label>
            <input
              id="volunteer-duty-areas"
              type="text"
              placeholder="e.g. Registration Desk, Stage Assistance, Transport"
              value={dutyAreas}
              onChange={(e) => setDutyAreas(e.target.value)}
              style={{ width: '100%', padding: '8px', marginTop: '4px' }}
            />
          </div>

          <div>
            <label htmlFor="volunteer-availability">Availability Notes</label>
            <textarea
              id="volunteer-availability"
              rows={2}
              placeholder="e.g. Available Day 1 & 2 morning shifts, unavailable after 17:00"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              style={{ width: '100%', padding: '8px', marginTop: '4px' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label htmlFor="volunteer-emergency-name">Emergency Contact Name</label>
              <input
                id="volunteer-emergency-name"
                type="text"
                placeholder="Full Name"
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                style={{ width: '100%', padding: '8px', marginTop: '4px' }}
              />
            </div>
            <div>
              <label htmlFor="volunteer-emergency-phone">Emergency Phone</label>
              <input
                id="volunteer-emergency-phone"
                type="tel"
                placeholder="+1 555-0199"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                style={{ width: '100%', padding: '8px', marginTop: '4px' }}
              />
            </div>
          </div>

          <div>
            <label htmlFor="volunteer-admin-notes">Administrative Notes (Internal Only)</label>
            <textarea
              id="volunteer-admin-notes"
              rows={2}
              placeholder="Private notes for operations managers"
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              style={{ width: '100%', padding: '8px', marginTop: '4px' }}
            />
          </div>

          <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
            <button type="button" className="button button--secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="button button--primary" disabled={submitting}>
              {submitting ? 'Assigning...' : 'Assign Volunteer'}
            </button>
          </footer>
        </form>
      </Card>
    </div>
  );
}

