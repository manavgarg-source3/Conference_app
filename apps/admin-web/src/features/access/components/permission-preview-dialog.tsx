'use client';

import React from 'react';
import { PermissionPreviewResult } from '../api/access-types';

interface PermissionPreviewDialogProps {
  isOpen: boolean;
  onClose: () => void;
  preview: PermissionPreviewResult | null;
  isLoading: boolean;
  userName: string;
}

export function PermissionPreviewDialog({
  isOpen,
  onClose,
  preview,
  isLoading,
  userName,
}: PermissionPreviewDialogProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full p-6 space-y-6 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Effective Permission Preview</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Simulated impact of proposed access changes for {userName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <span className="sr-only">Close</span>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {isLoading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-slate-500">Calculating effective permissions...</p>
          </div>
        ) : !preview ? (
          <div className="py-8 text-center text-sm text-slate-500">
            No preview data available.
          </div>
        ) : (
          <div className="space-y-6">
            {/* Summary counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                <span className="text-xs text-slate-500 block">Current Effective</span>
                <span className="text-xl font-bold text-slate-800">{preview.currentEffective.length}</span>
              </div>
              <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-200 text-center">
                <span className="text-xs text-indigo-600 block">Proposed Effective</span>
                <span className="text-xl font-bold text-indigo-700">{preview.proposedEffective.length}</span>
              </div>
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-center">
                <span className="text-xs text-emerald-600 block">Newly Granted</span>
                <span className="text-xl font-bold text-emerald-700">+{preview.newlyGranted.length}</span>
              </div>
              <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-center">
                <span className="text-xs text-rose-600 block">Newly Denied</span>
                <span className="text-xl font-bold text-rose-700">-{preview.newlyDenied.length}</span>
              </div>
            </div>

            {/* Newly Granted */}
            {preview.newlyGranted.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-emerald-700 uppercase tracking-wider mb-2">
                  Newly Granted Permissions ({preview.newlyGranted.length})
                </h4>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 bg-emerald-50/50 rounded-lg border border-emerald-200">
                  {preview.newlyGranted.map((perm) => (
                    <span
                      key={perm}
                      className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium bg-emerald-100 text-emerald-800"
                    >
                      +{perm}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Newly Denied */}
            {preview.newlyDenied.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-rose-700 uppercase tracking-wider mb-2">
                  Newly Denied / Removed Permissions ({preview.newlyDenied.length})
                </h4>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 bg-rose-50/50 rounded-lg border border-rose-200">
                  {preview.newlyDenied.map((perm) => (
                    <span
                      key={perm}
                      className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium bg-rose-100 text-rose-800"
                    >
                      -{perm}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {preview.newlyGranted.length === 0 && preview.newlyDenied.length === 0 && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-center text-slate-600">
                The proposed configuration will not change the set of effective permissions for this member.
              </div>
            )}

            {/* Inherited from Roles */}
            <div>
              <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                Inherited from Assigned Roles ({preview.inheritedFromRoles.length})
              </h4>
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 bg-slate-50 rounded-lg border border-slate-200">
                {preview.inheritedFromRoles.map((perm) => (
                  <span
                    key={perm}
                    className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono bg-white text-slate-700 border border-slate-200"
                  >
                    {perm}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
}

