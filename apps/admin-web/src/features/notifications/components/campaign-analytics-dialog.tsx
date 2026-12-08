'use client';

import { X, CheckCircle2, AlertTriangle, Smartphone, RefreshCw, Eye } from 'lucide-react';
import type { CampaignAnalytics } from '../api/notification-types';

interface CampaignAnalyticsDialogProps {
  analytics: CampaignAnalytics | undefined;
  isLoading: boolean;
  isRetrying?: boolean;
  onClose: () => void;
  onRetry?: () => void;
}

export function CampaignAnalyticsDialog({
  analytics,
  isLoading,
  isRetrying,
  onClose,
  onRetry,
}: CampaignAnalyticsDialogProps) {
  if (isLoading || !analytics) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="w-full max-w-2xl rounded-2xl bg-white p-8 text-center shadow-2xl">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-3 border-indigo-600 border-t-transparent" />
          <p className="mt-3 text-sm font-medium text-zinc-600">Loading campaign telemetry...</p>
        </div>
      </div>
    );
  }

  const successRate =
    analytics.queuedDeliveries > 0
      ? Math.round((analytics.providerAccepted / analytics.queuedDeliveries) * 100)
      : 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="relative w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl my-8">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-zinc-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-zinc-900">{analytics.name}</h2>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 border border-indigo-200">
                {analytics.status}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-500">Live delivery telemetry and provider dispatch logs</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Metrics Overview */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
            <div className="text-xs font-medium text-zinc-500">Targeted Audience</div>
            <div className="mt-1 text-2xl font-bold text-zinc-900">{analytics.targetedRecipients}</div>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-emerald-800">Delivered</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">{analytics.providerAccepted}</div>
          </div>
          <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-rose-800">Failed / Retrying</span>
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            </div>
            <div className="mt-1 text-2xl font-bold text-rose-700">{analytics.failedDeliveries}</div>
          </div>
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-indigo-800">In-App Read</span>
              <Eye className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-1 text-2xl font-bold text-indigo-700">{analytics.inAppReadCount}</div>
          </div>
        </div>

        {/* Success Rate Progress Bar */}
        <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 mb-1.5">
            <span>Overall Delivery Success Rate</span>
            <span>{successRate}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                successRate >= 90 ? 'bg-emerald-500' : successRate >= 70 ? 'bg-amber-500' : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, successRate))}%` }}
            />
          </div>
        </div>

        {/* Channels Breakdown */}
        <div className="mt-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">Channel Dispatch Summary</h4>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Object.entries(analytics.channelBreakdown).map(([channel, stats]) => (
              <div key={channel} className="rounded-lg border border-zinc-200 p-3 text-xs bg-zinc-50/50">
                <div className="font-bold text-zinc-800">{channel}</div>
                <div className="mt-1 flex items-center justify-between text-zinc-600">
                  <span>Sent: <strong className="text-emerald-700">{stats.sent}</strong></span>
                  {stats.failed > 0 && <span>Failed: <strong className="text-rose-700">{stats.failed}</strong></span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Deliveries Table */}
        <div className="mt-5">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              Provider Telemetry Log (Last {analytics.recentDeliveries.length})
            </h4>
            {analytics.failedDeliveries > 0 && onRetry && (
              <button
                type="button"
                disabled={isRetrying}
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
                Retry Failed Deliveries
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto rounded-xl border border-zinc-200 bg-white">
            {analytics.recentDeliveries.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-500">
                No individual device deliveries logged yet (notifications enqueued in outbox).
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 font-semibold sticky top-0">
                  <tr>
                    <th className="px-3.5 py-2">Recipient</th>
                    <th className="px-3.5 py-2">Platform</th>
                    <th className="px-3.5 py-2">Status</th>
                    <th className="px-3.5 py-2">FCM Message ID / Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700">
                  {analytics.recentDeliveries.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50/50">
                      <td className="px-3.5 py-2 font-medium text-zinc-900">{item.recipientName}</td>
                      <td className="px-3.5 py-2">
                        <span className="inline-flex items-center gap-1 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700">
                          <Smartphone className="h-3 w-3" /> {item.platform}
                        </span>
                      </td>
                      <td className="px-3.5 py-2">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            item.status === 'ACCEPTED_BY_FCM' || item.status === 'DELIVERED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : item.status === 'TOKEN_INVALID'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-3.5 py-2 font-mono text-[11px] text-zinc-500 truncate max-w-xs">
                        {item.fcmMessageId || item.failureMessage || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 flex justify-end border-t border-zinc-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 transition"
          >
            Close Telemetry
          </button>
        </div>
      </div>
    </div>
  );
}
