'use client';

import { useState, type FormEvent } from 'react';
import { Plus, CheckSquare } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { VolunteerDuty, VolunteerDutyPriority, VolunteerTeam } from '../api/volunteer-types';

interface VolunteerDutyManagementProps {
  duties: VolunteerDuty[];
  teams: VolunteerTeam[];
  loading?: boolean;
  canManage?: boolean;
  onCreateDuty: (data: {
    name: string;
    code: string;
    description?: string;
    teamId?: string | null;
    requiredSkills: string[];
    requiredVolunteerCount: number;
    priority: VolunteerDutyPriority;
  }) => Promise<void>;
}

export function VolunteerDutyManagement({
  duties,
  teams,
  loading,
  canManage,
  onCreateDuty,
}: VolunteerDutyManagementProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [teamId, setTeamId] = useState('');
  const [skills, setSkills] = useState('');
  const [requiredCount, setRequiredCount] = useState(1);
  const [priority, setPriority] = useState<VolunteerDutyPriority>('NORMAL');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onCreateDuty({
        name,
        code,
        description,
        teamId: teamId || null,
        requiredSkills: skills.split(',').map((s) => s.trim()).filter(Boolean),
        requiredVolunteerCount: requiredCount,
        priority,
      });
      setName('');
      setCode('');
      setDescription('');
      setTeamId('');
      setSkills('');
      setRequiredCount(1);
      setShowCreate(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create duty.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2>Operational Duties</h2>
          <p className="muted">Define reusable duty templates such as QR scanning, speaker assistance, and help desk.</p>
        </div>
        {canManage && (
          <button className="button button--primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> Create Duty
          </button>
        )}
      </div>

      {error && <Card role="alert" className="transport-alert">{error}</Card>}

      {loading ? (
        <div className="transport-state">Loading duties...</div>
      ) : duties.length === 0 ? (
        <Card className="empty-module">
          <CheckSquare size={32} />
          <h3>No duties configured yet</h3>
          <p className="muted">Create operational duty definitions to schedule volunteer shifts.</p>
        </Card>
      ) : (
        <div className="transport-table-wrap">
          <table className="transport-table">
            <thead>
              <tr>
                <th>Duty Name</th>
                <th>Code</th>
                <th>Team</th>
                <th>Priority</th>
                <th>Staffing Needed</th>
                <th>Required Skills</th>
                <th>Scheduled Shifts</th>
              </tr>
            </thead>
            <tbody>
              {duties.map((duty) => (
                <tr key={duty.id}>
                  <td>
                    <strong>{duty.name}</strong>
                    {duty.description && <small>{duty.description}</small>}
                  </td>
                  <td>{duty.code}</td>
                  <td>{duty.team?.name || <span className="muted">General</span>}</td>
                  <td>
                    <span className={`badge priority-${duty.priority.toLowerCase()}`}>
                      {duty.priority}
                    </span>
                  </td>
                  <td>{duty.requiredVolunteerCount} volunteer(s)</td>
                  <td>
                    {duty.requiredSkills && duty.requiredSkills.length > 0 ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {duty.requiredSkills.map((sk) => (
                          <span key={sk} className="filter-badge">{sk}</span>
                        ))}
                      </div>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td>{duty._count?.shifts ?? 0} shifts</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Duty Modal */}
      {showCreate && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <Card className="modal-content" style={{ maxWidth: '540px', width: '100%' }}>
            <h3>Create Operational Duty</h3>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
              <div>
                <label htmlFor="duty-name">Duty Name *</label>
                <input
                  id="duty-name"
                  type="text"
                  required
                  placeholder="e.g. Session Room Audio Assistance"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                />
              </div>

              <div>
                <label htmlFor="duty-code">Duty Code *</label>
                <input
                  id="duty-code"
                  type="text"
                  required
                  placeholder="e.g. AUDIO-ASSIST"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                />
              </div>

              <div>
                <label htmlFor="duty-team">Department / Team</label>
                <select
                  id="duty-team"
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                >
                  <option value="">General Operations (No specific team)</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label htmlFor="duty-priority">Priority</label>
                  <select
                    id="duty-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as VolunteerDutyPriority)}
                    style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                  >
                    <option value="LOW">Low</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="duty-count">Staffing Required</label>
                  <input
                    id="duty-count"
                    type="number"
                    min={1}
                    max={20}
                    value={requiredCount}
                    onChange={(e) => setRequiredCount(Number(e.target.value))}
                    style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="duty-skills">Required Skills (comma-separated)</label>
                <input
                  id="duty-skills"
                  type="text"
                  placeholder="e.g. Audio, Technical, Fast Typing"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                />
              </div>

              <div>
                <label htmlFor="duty-desc">Description</label>
                <textarea
                  id="duty-desc"
                  rows={2}
                  placeholder="Detailed instructions for the duty"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  style={{ width: '100%', padding: '8px', marginTop: '4px' }}
                />
              </div>

              <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                <button type="button" className="button button--secondary" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button type="submit" className="button button--primary" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Duty'}
                </button>
              </footer>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}

