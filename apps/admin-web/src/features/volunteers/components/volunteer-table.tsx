'use client';

import Link from 'next/link';
import type { VolunteerProfile } from '../api/volunteer-types';

interface VolunteerTableProps {
  volunteers: VolunteerProfile[];
  loading?: boolean;
}

export function VolunteerTable({ volunteers, loading }: VolunteerTableProps) {
  if (loading) {
    return <div className="transport-state">Loading volunteers directory...</div>;
  }

  if (volunteers.length === 0) {
    return (
      <div className="transport-state">
        <strong>No volunteers found</strong>
        <span>Assign conference members as volunteers or adjust your search filters.</span>
      </div>
    );
  }

  return (
    <div className="transport-table-wrap">
      <table className="transport-table">
        <thead>
          <tr>
            <th>Volunteer</th>
            <th>Registration</th>
            <th>Status</th>
            <th>Skills</th>
            <th>Teams</th>
            <th>Shifts</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {volunteers.map((vol) => (
            <tr key={vol.id}>
              <td>
                <strong>{vol.membership.user.name}</strong>
                <small>{vol.membership.user.email}</small>
              </td>
              <td>{vol.membership.registrationId}</td>
              <td>
                <span className={`status-badge status-${vol.status.toLowerCase()}`}>
                  {vol.status}
                </span>
              </td>
              <td>
                {vol.skills && vol.skills.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {vol.skills.slice(0, 3).map((skill) => (
                      <span key={skill} className="filter-badge">
                        {skill}
                      </span>
                    ))}
                    {vol.skills.length > 3 && <small className="muted">+{vol.skills.length - 3}</small>}
                  </div>
                ) : (
                  <span className="muted">—</span>
                )}
              </td>
              <td>
                {vol.teamMemberships && vol.teamMemberships.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {vol.teamMemberships.map((tm) => (
                      <span key={tm.id} className="badge badge--secondary">
                        {tm.team.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="muted">—</span>
                )}
              </td>
              <td>{vol._count?.shiftAssignments ?? 0} active</td>
              <td className="transport-actions">
                <Link href={`/dashboard/volunteers/${vol.id}`} className="button button--secondary button--sm">
                  View Profile
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

