'use client';

import React from 'react';
import type { AdminTicketFilters } from '../schemas/helpdesk-types';

interface Props {
  filters: AdminTicketFilters;
  onFilterChange: (filters: AdminTicketFilters) => void;
  onClear: () => void;
}

export function TicketFilters({ filters, onFilterChange, onClear }: Props) {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '10px',
        alignItems: 'center',
        marginBottom: '16px',
        padding: '12px 16px',
        backgroundColor: '#ffffff',
        borderRadius: '8px',
        border: '1px solid #e2e8f0',
      }}
    >
      {/* Search Input */}
      <input
        type="text"
        placeholder="Search tickets, subject, participant..."
        value={filters.search || ''}
        onChange={(e) => onFilterChange({ ...filters, search: e.target.value, page: 1 })}
        style={{
          padding: '6px 12px',
          borderRadius: '6px',
          border: '1px solid #cbd5e1',
          fontSize: '0.85rem',
          minWidth: '220px',
          flex: 1,
        }}
      />

      {/* Status Filter */}
      <select
        value={filters.status || ''}
        onChange={(e) => onFilterChange({ ...filters, status: e.target.value || undefined, page: 1 })}
        style={{
          padding: '6px 10px',
          borderRadius: '6px',
          border: '1px solid #cbd5e1',
          fontSize: '0.85rem',
          backgroundColor: '#ffffff',
        }}
      >
        <option value="">All Statuses</option>
        <option value="OPEN">Open</option>
        <option value="ASSIGNED">Assigned</option>
        <option value="IN_PROGRESS">In Progress</option>
        <option value="WAITING_FOR_PARTICIPANT">Awaiting Participant</option>
        <option value="RESOLVED">Resolved</option>
        <option value="CLOSED">Closed</option>
        <option value="REOPENED">Reopened</option>
      </select>

      {/* Priority Filter */}
      <select
        value={filters.priority || ''}
        onChange={(e) => onFilterChange({ ...filters, priority: e.target.value || undefined, page: 1 })}
        style={{
          padding: '6px 10px',
          borderRadius: '6px',
          border: '1px solid #cbd5e1',
          fontSize: '0.85rem',
          backgroundColor: '#ffffff',
        }}
      >
        <option value="">All Priorities</option>
        <option value="LOW">Low</option>
        <option value="NORMAL">Normal</option>
        <option value="HIGH">High</option>
        <option value="URGENT">Urgent</option>
      </select>

      {/* Category Filter */}
      <select
        value={filters.category || ''}
        onChange={(e) => onFilterChange({ ...filters, category: e.target.value || undefined, page: 1 })}
        style={{
          padding: '6px 10px',
          borderRadius: '6px',
          border: '1px solid #cbd5e1',
          fontSize: '0.85rem',
          backgroundColor: '#ffffff',
        }}
      >
        <option value="">All Categories</option>
        <option value="REGISTRATION">Registration</option>
        <option value="LOGIN_ACCOUNT">Login & Account</option>
        <option value="PAYMENT_INVOICE">Payment & Invoice</option>
        <option value="CONFERENCE_INFO">Conference Info</option>
        <option value="PROGRAMME_SCHEDULE">Programme & Schedule</option>
        <option value="SESSION_SPEAKER">Session & Speaker</option>
        <option value="VENUE_FACILITIES">Venue & Facilities</option>
        <option value="TRANSPORT_ACCOMMODATION">Transport & Accommodation</option>
        <option value="CERTIFICATE">Certificate</option>
        <option value="TECHNICAL_PROBLEM">Technical Problem</option>
        <option value="OTHER">Other</option>
      </select>

      {/* Assignment Filter */}
      <select
        value={filters.assignedToMembershipId || ''}
        onChange={(e) => onFilterChange({ ...filters, assignedToMembershipId: e.target.value || undefined, page: 1 })}
        style={{
          padding: '6px 10px',
          borderRadius: '6px',
          border: '1px solid #cbd5e1',
          fontSize: '0.85rem',
          backgroundColor: '#ffffff',
        }}
      >
        <option value="">All Assignments</option>
        <option value="UNASSIGNED">Unassigned Only</option>
      </select>

      {/* Clear Button */}
      <button
        type="button"
        onClick={onClear}
        style={{
          padding: '6px 12px',
          borderRadius: '6px',
          border: '1px solid #e2e8f0',
          backgroundColor: '#f1f5f9',
          color: '#475569',
          fontSize: '0.85rem',
          cursor: 'pointer',
          fontWeight: 500,
        }}
      >
        Clear
      </button>
    </div>
  );
}
