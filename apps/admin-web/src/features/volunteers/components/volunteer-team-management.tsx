'use client';

import { useState, type FormEvent } from 'react';
import { Plus, Users, UserPlus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { VolunteerProfile, VolunteerTeam } from '../api/volunteer-types';

interface VolunteerTeamManagementProps {
  teams: VolunteerTeam[];
  volunteers: VolunteerProfile[];
  loading?: boolean;
  canManage?: boolean;
  onCreateTeam: (data: { name: string; code: string; description?: string }) => Promise<void>;
  onAddMember: (teamId: string, volunteerProfileId: string, role: 'MEMBER' | 'COORDINATOR' | 'LEAD') => Promise<void>;
}

export function VolunteerTeamManagement({
  teams,
  volunteers,
  loading,
  canManage,
  onCreateTeam,
  onAddMember,
}: VolunteerTeamManagementProps) {
  const [showCreateTeam, setShowCreateTeam] = useState(false);
  const [showAddMember, setShowAddMember] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [selectedVolunteer, setSelectedVolunteer] = useState('');
  const [memberRole, setMemberRole] = useState<'MEMBER' | 'COORDINATOR' | 'LEAD'>('MEMBER');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleCreateTeamSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onCreateTeam({ name, code, description });
      setName('');
      setCode('');
      setDescription('');
      setShowCreateTeam(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create team.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddMemberSubmit(e: FormEvent) {
    e.preventDefault();
    if (!showAddMember || !selectedVolunteer) return;
    setError('');
    setSubmitting(true);
    try {
      await onAddMember(showAddMember, selectedVolunteer, memberRole);
      setSelectedVolunteer('');
      setShowAddMember(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign team member.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2>Volunteer Teams & Departments</h2>
          <p className="muted">Organize conference operations across registration, logistics, AV, and hospitality.</p>
        </div>
        {canManage && (
          <button className="button button--primary" onClick={() => setShowCreateTeam(true)}>
            <Plus size={16} /> Create Team
          </button>
        )}
      </div>

      {error && <Card role="alert" className="transport-alert">{error}</Card>}

      {loading ? (
        <div className="transport-state">Loading teams directory...</div>
      ) : teams.length === 0 ? (
        <Card className="empty-module">
          <Users size={32} />
          <h3>No teams created yet</h3>
          <p className="muted">Create teams such as Registration, Hospitality, or Stage Support.</p>
        </Card>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
          {teams.map((team) => (
            <Card key={team.id} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h3 style={{ margin: 0 }}>{team.name}</h3>
                  <small className="muted">{team.code}</small>
                </div>
                <span className={`status-badge ${team.isActive ? 'status-active' : 'status-inactive'}`}>
                  {team.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              <p style={{ fontSize: '14px', margin: '4px 0' }}>{team.description || 'No description provided.'}</p>

              <div style={{ display: 'flex', gap: '16px', fontSize: '13px', marginTop: '8px' }}>
                <span><strong>{team._count?.members ?? 0}</strong> Volunteers</span>
                <span><strong>{team._count?.duties ?? 0}</strong> Duties</span>
              </div>

              {canManage && (
                <div style={{ marginTop: '12px', borderTop: '1px solid var(--color-border, #e5e7eb)', paddingTop: '8px' }}>
                  <button
                    className="button button--secondary button--sm"
                    onClick={() => setShowAddMember(team.id)}
                  >
                    <UserPlus size={14} /> Assign Volunteer
                  </button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Create Team Modal */}
      {showCreateTeam && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <Card className="modal-content" style={{ maxWidth: '500px', width: '100%' }}>
            <h3>Create Volunteer Team</h3>
            <form onSubmit={handleCreateTeamSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
              <div>
                <label htmlFor="team-name">Team Name *</label>
                <input
                  id="team-name"
                  type="text"
                  required
                  placeholder="e.g. Registration & Check-in"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                />
              </div>
              <div>
                <label htmlFor="team-code">Team Code *</label>
                <input
                  id="team-code"
                  type="text"
                  required
                  placeholder="e.g. REG-TEAM"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                />
              </div>
              <div>
                <label htmlFor="team-desc">Description</label>
                <textarea
                  id="team-desc"
                  rows={3}
                  placeholder="Operational responsibilities"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                />
              </div>
              <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                <button type="button" className="button button--secondary" onClick={() => setShowCreateTeam(false)}>
                  Cancel
                </button>
                <button type="submit" className="button button--primary" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Team'}
                </button>
              </footer>
            </form>
          </Card>
        </div>
      )}

      {/* Add Member Modal */}
      {showAddMember && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <Card className="modal-content" style={{ maxWidth: '480px', width: '100%' }}>
            <h3>Assign Volunteer to Team</h3>
            <form onSubmit={handleAddMemberSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
              <div>
                <label htmlFor="select-volunteer">Select Volunteer *</label>
                <select
                  id="select-volunteer"
                  required
                  value={selectedVolunteer}
                  onChange={(e) => setSelectedVolunteer(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                >
                  <option value="">Choose a volunteer...</option>
                  {volunteers.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.membership.user.name} ({v.membership.registrationId})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="select-role">Team Role</label>
                <select
                  id="select-role"
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value as 'MEMBER' | 'COORDINATOR' | 'LEAD')}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                >
                  <option value="MEMBER">Member</option>
                  <option value="LEAD">Team Lead</option>
                  <option value="COORDINATOR">Coordinator</option>
                </select>
              </div>
              <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                <button type="button" className="button button--secondary" onClick={() => setShowAddMember(null)}>
                  Cancel
                </button>
                <button type="submit" className="button button--primary" disabled={submitting}>
                  {submitting ? 'Assigning...' : 'Assign to Team'}
                </button>
              </footer>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}

