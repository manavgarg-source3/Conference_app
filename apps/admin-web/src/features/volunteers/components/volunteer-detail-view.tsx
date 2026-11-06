'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { VolunteerProfile, VolunteerStatus } from '../api/volunteer-types';

interface VolunteerDetailViewProps {
  volunteer: VolunteerProfile;
  canManage?: boolean;
  onUpdateStatus?: (status: VolunteerStatus) => Promise<void>;
}

export function VolunteerDetailView({ volunteer, canManage, onUpdateStatus }: VolunteerDetailViewProps) {
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');

  async function handleStatusChange(status: VolunteerStatus) {
    if (!onUpdateStatus) return;
    setUpdating(true);
    setError('');
    try {
      await onUpdateStatus(status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setUpdating(false);
    }
  }

  const user = volunteer.membership.user;

  return (
    <div className="page-stack" data-testid="volunteer-detail-view">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Link href="/dashboard/volunteers" className="button button--secondary button--sm" style={{ marginBottom: '8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <ArrowLeft size={14} /> Back to Volunteers
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <h1>{user.name}</h1>
            <span className={`status-badge status-${volunteer.status.toLowerCase()}`}>
              {volunteer.status}
            </span>
          </div>
          <p className="muted">
            Registration: <strong>{volunteer.membership.registrationId}</strong> | Email: <strong>{user.email}</strong> {user.phone ? `| Phone: ${user.phone}` : ''}
          </p>
        </div>

        {canManage && (
          <div style={{ display: 'flex', gap: '8px' }}>
            {volunteer.status === 'ACTIVE' ? (
              <button
                className="button button--secondary"
                disabled={updating}
                onClick={() => handleStatusChange('INACTIVE')}
              >
                Mark Inactive
              </button>
            ) : (
              <button
                className="button button--primary"
                disabled={updating}
                onClick={() => handleStatusChange('ACTIVE')}
              >
                Activate Volunteer
              </button>
            )}
          </div>
        )}
      </header>

      {error && <Card role="alert" className="transport-alert">{error}</Card>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
        {/* Skills & Preferences */}
        <Card>
          <h3>Skills & Expertise</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '12px 0' }}>
            {volunteer.skills && volunteer.skills.length > 0 ? (
              volunteer.skills.map((skill) => (
                <span key={skill} className="filter-badge">
                  {skill}
                </span>
              ))
            ) : (
              <p className="muted">No skills listed.</p>
            )}
          </div>

          <h4 style={{ marginTop: '16px' }}>Languages</h4>
          <p>{volunteer.languages?.join(', ') || 'English'}</p>

          <h4 style={{ marginTop: '16px' }}>Preferred Duty Areas</h4>
          <p>{volunteer.preferredDutyAreas?.join(', ') || 'No preference stated'}</p>

          <h4 style={{ marginTop: '16px' }}>Availability</h4>
          <p className="muted">{volunteer.availabilityNotes || 'Standard availability'}</p>
        </Card>

        {/* Operational Security & Emergency Info */}
        <Card>
          <h3>Operational Information</h3>
          {volunteer.emergencyContactName ? (
            <div style={{ marginTop: '12px' }}>
              <h4>Emergency Contact</h4>
              <p>
                <strong>{volunteer.emergencyContactName}</strong>
                <br />
                {volunteer.emergencyContactPhone}
              </p>
            </div>
          ) : (
            <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '6px' }} className="muted">
              <ShieldAlert size={16} /> Restricted or no emergency contact registered
            </div>
          )}

          {volunteer.adminNotes && (
            <div style={{ marginTop: '20px' }}>
              <h4>Administrative Notes (Manager Access Only)</h4>
              <p style={{ background: 'var(--color-bg-muted, #f3f4f6)', padding: '10px', borderRadius: '4px', fontSize: '13px' }}>
                {volunteer.adminNotes}
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* Team Allocations */}
      <Card>
        <h3>Assigned Teams & Departments</h3>
        {volunteer.teamMemberships && volunteer.teamMemberships.length > 0 ? (
          <div className="transport-table-wrap" style={{ marginTop: '12px' }}>
            <table className="transport-table">
              <thead>
                <tr>
                  <th>Team</th>
                  <th>Code</th>
                  <th>Role</th>
                  <th>Joined Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {volunteer.teamMemberships.map((tm) => (
                  <tr key={tm.id}>
                    <td><strong>{tm.team.name}</strong></td>
                    <td>{tm.team.code}</td>
                    <td><span className="badge badge--secondary">{tm.role}</span></td>
                    <td>{new Date(tm.joinedAt).toLocaleDateString()}</td>
                    <td>{tm.isActive ? 'Active' : 'Past'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted" style={{ marginTop: '8px' }}>Not currently assigned to any volunteer team.</p>
        )}
      </Card>
    </div>
  );
}

