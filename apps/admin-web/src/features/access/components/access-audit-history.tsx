'use client';

import React from 'react';
import { AccessAuditLogItem } from '../api/access-types';

interface AccessAuditHistoryProps {
  logs: AccessAuditLogItem[];
  isLoading?: boolean;
}

export function AccessAuditHistory({ logs, isLoading }: AccessAuditHistoryProps) {
  if (isLoading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-slate-200 rounded w-1/4"></div>
          <div className="h-10 bg-slate-100 rounded"></div>
          <div className="h-10 bg-slate-100 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="p-6 border-b border-slate-200">
        <h3 className="text-lg font-semibold text-slate-900">Access Audit History</h3>
        <p className="text-sm text-slate-500">
          Immutable audit trail of role assignments and direct permission overrides for this member.
        </p>
      </div>

      {logs.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          No access modification audit records found for this member.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 overflow-x-auto">
          <table className="min-w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th scope="col" className="px-6 py-3">Timestamp</th>
                <th scope="col" className="px-6 py-3">Action</th>
                <th scope="col" className="px-6 py-3">Performed By</th>
                <th scope="col" className="px-6 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {logs.map((log) => {
                const formattedDate = new Date(log.timestamp).toLocaleString();
                const metadata = log.metadata || {};

                return (
                  <tr key={log.id} className="hover:bg-slate-50/50">
                    <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500 font-mono">
                      {formattedDate}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                          log.action.toLowerCase().includes('role')
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-purple-50 text-purple-700 border border-purple-200'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-xs font-medium text-slate-900">{log.actorName}</div>
                      <div className="text-xs text-slate-500">{log.actorEmail}</div>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600 max-w-md">
                      <div className="space-y-1">
                        {Boolean(metadata.reason) && (
                          <div>
                            <span className="font-semibold text-slate-700">Reason: </span>
                            <span>{String(metadata.reason)}</span>
                          </div>
                        )}
                        {Array.isArray(metadata.roles) && (
                          <div>
                            <span className="font-semibold text-slate-700">Roles: </span>
                            <span>{metadata.roles.join(', ')}</span>
                          </div>
                        )}
                        {Array.isArray(metadata.addedRoles) && metadata.addedRoles.length > 0 && (
                          <div>
                            <span className="font-semibold text-emerald-700">Added roles: </span>
                            <span>{metadata.addedRoles.join(', ')}</span>
                          </div>
                        )}
                        {Array.isArray(metadata.removedRoles) && metadata.removedRoles.length > 0 && (
                          <div>
                            <span className="font-semibold text-rose-700">Removed roles: </span>
                            <span>{metadata.removedRoles.join(', ')}</span>
                          </div>
                        )}
                        {Array.isArray(metadata.overrides) && (
                          <div>
                            <span className="font-semibold text-slate-700">Overrides: </span>
                            <span className="font-mono text-[11px]">
                              {metadata.overrides
                                .map((o: unknown) => {
                                  if (typeof o === 'object' && o !== null) {
                                    const item = o as Record<string, unknown>;
                                    return `${item.code} (${item.effect})`;
                                  }
                                  return String(o);
                                })
                                .join(', ')}
                            </span>
                          </div>
                        )}
                        {!metadata.reason && !metadata.roles && !metadata.overrides && (
                          <pre className="text-[11px] font-mono text-slate-500 bg-slate-50 p-1 rounded overflow-x-auto">
                            {JSON.stringify(metadata, null, 2)}
                          </pre>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
