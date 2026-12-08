'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Send,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  Layers,
  FilePlus2,
  Search,
  Filter,
  Copy,
  Trash2,
  Activity,
  Plus,
  RefreshCw,
  FileText,
  Clock,
  ExternalLink,
  X,
  Settings,
} from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import {
  useNotificationOverview,
  useNotificationCampaigns,
  useNotificationTemplates,
  useNotificationCampaignMutations,
  useNotificationTemplateMutations,
} from '@/features/notifications/hooks/use-notifications';
import { NotificationComposerDialog } from '@/features/notifications/components/notification-composer-dialog';
import { CampaignAnalyticsDialog } from '@/features/notifications/components/campaign-analytics-dialog';
import { TemplateManagementDialog } from '@/features/notifications/components/template-management-dialog';
import { SessionRemindersSettingsPanel } from '@/features/notifications/components/session-reminders-settings-panel';
import type {
  CampaignRecord,
  CampaignFilters,
  CampaignStatus,
  NotificationCategory,
  CreateCampaignInput,
} from '@/features/notifications/api/notification-types';
import { subscribeRealtime } from '@/lib/realtime/socket-client';

function formatDateTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export default function NotificationsPage() {
  const { activeConference, accessToken, hasPermission } = useSession();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const canRead =
    hasPermission('notification.campaign.read') ||
    hasPermission('notification.campaign.manage');
  const canCreate =
    hasPermission('notification.campaign.create') ||
    hasPermission('notification.campaign.manage');
  const canSend =
    hasPermission('notification.campaign.send') ||
    hasPermission('notification.campaign.manage');
  const canSchedule =
    hasPermission('notification.campaign.schedule') ||
    hasPermission('notification.campaign.manage');
  const canCancel =
    hasPermission('notification.campaign.cancel') ||
    hasPermission('notification.campaign.manage');
  const canManageSettings =
    hasPermission('notification.campaign.manage') ||
    hasPermission('programme.manage');

  // Filters & State
  const [activeTab, setActiveTab] = useState<'campaigns' | 'scheduled' | 'settings'>('campaigns');
  const [filters, setFilters] = useState<CampaignFilters>({ page: 1, limit: 20 });
  const [composerOpen, setComposerOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<CampaignRecord | null>(null);
  const [selectedAnalyticsCampaignId, setSelectedAnalyticsCampaignId] = useState<string | null>(null);

  const editionId = activeConference?.id;
  const timezone = activeConference?.timezone ?? 'UTC';

  useEffect(() => {
    if (!editionId || !accessToken || !canRead) return;
    return subscribeRealtime(accessToken, editionId, 'notifications', [
      'notification.campaign.created', 'notification.campaign.scheduled', 'notification.campaign.started',
      'notification.campaign.progress', 'notification.delivery.accepted', 'notification.delivery.failed',
      'notification.campaign.completed', 'notification.campaign.cancelled',
      'notification.settings.updated',
    ], () => {
      void queryClient.invalidateQueries({ queryKey: ['notification-campaigns', editionId] });
      void queryClient.invalidateQueries({ queryKey: ['notifications-overview', editionId] });
      void queryClient.invalidateQueries({ queryKey: ['session-reminder-settings', editionId] });
    });
  }, [editionId, accessToken, canRead, queryClient]);

  // React Queries
  const overviewQuery = useNotificationOverview(editionId);
  const campaignsQuery = useNotificationCampaigns(editionId, filters);
  const templatesQuery = useNotificationTemplates(editionId);

  // Mutations
  const campaignMutations = useNotificationCampaignMutations(editionId);
  const templateMutations = useNotificationTemplateMutations(editionId);

  if (!canRead) {
    return (
      <div className="p-8 text-center" data-testid="notifications-unauthorized">
        <Bell className="mx-auto mb-3 h-10 w-10 text-rose-500" />
        <h1 className="text-lg font-bold text-zinc-900">Access Restricted</h1>
        <p className="mt-1 text-sm text-zinc-600">
          You do not have permission to access the Notification Management Center.
        </p>
      </div>
    );
  }

  const overview = overviewQuery.data;
  const campaigns = campaignsQuery.data?.items ?? [];
  const templates = templatesQuery.data ?? [];

  const handleCreateOrUpdateCampaign = async (
    input: CreateCampaignInput,
    sendNow: boolean
  ) => {
    try {
      if (editingCampaign) {
        await campaignMutations.update.mutateAsync({
          id: editingCampaign.id,
          input,
        });
        if (sendNow) {
          await campaignMutations.send.mutateAsync(editingCampaign.id);
          notify('Campaign updated and broadcast dispatched.');
        } else {
          notify('Campaign updated.');
        }
      } else {
        await campaignMutations.create.mutateAsync(input);
        notify(
          sendNow
            ? 'Campaign broadcast dispatched immediately.'
            : input.scheduledAt
            ? 'Campaign scheduled successfully.'
            : 'Campaign draft saved.'
        );
      }
      setComposerOpen(false);
      setEditingCampaign(null);
    } catch (err: any) {
      notify(err?.message || 'Operation failed');
    }
  };

  const handleSendNow = async (campaign: CampaignRecord) => {
    if (!window.confirm(`Broadcast "${campaign.name}" immediately to all eligible devices?`)) {
      return;
    }
    try {
      await campaignMutations.send.mutateAsync(campaign.id);
      notify('Broadcast initiated.');
    } catch (err: any) {
      notify(err?.message || 'Send failed');
    }
  };

  const handleCancelCampaign = async (campaign: CampaignRecord) => {
    if (!window.confirm(`Cancel scheduled campaign "${campaign.name}"?`)) return;
    try {
      await campaignMutations.cancel.mutateAsync(campaign.id);
      notify('Campaign cancelled.');
    } catch (err: any) {
      notify(err?.message || 'Cancel failed');
    }
  };

  const handleDuplicateCampaign = async (campaign: CampaignRecord) => {
    try {
      await campaignMutations.duplicate.mutateAsync(campaign.id);
      notify('Campaign duplicated into a new draft.');
    } catch (err: any) {
      notify(err?.message || 'Duplicate failed');
    }
  };

  const handleRetryFailed = async (campaignId: string) => {
    try {
      const res = await campaignMutations.retry.mutateAsync(campaignId);
      notify(`Retrying ${res.retriedCount} failed deliveries.`);
    } catch (err: any) {
      notify(err?.message || 'Retry failed');
    }
  };

  return (
    <div className="space-y-6 p-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-zinc-900 tracking-tight">
              Notification Management Center
            </h1>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200">
              FCM Live
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-500">
            Create, schedule, target, and monitor push notifications and in-app communications.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTemplatesOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 shadow-sm transition"
          >
            <FileText className="h-4 w-4 text-zinc-500" />
            Templates ({templates.length})
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setEditingCampaign(null);
                setComposerOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm transition"
            >
              <Plus className="h-4 w-4" />
              New Campaign
            </button>
          )}
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-zinc-500">Total Campaigns</div>
          <div className="mt-1 text-2xl font-bold text-zinc-900">{overview?.totalCampaigns ?? '—'}</div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-zinc-500">Drafts</div>
          <div className="mt-1 text-2xl font-bold text-zinc-700">{overview?.draftCampaigns ?? '—'}</div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <div className="text-xs font-medium text-amber-800">Scheduled</div>
          <div className="mt-1 text-2xl font-bold text-amber-800">{overview?.scheduledCampaigns ?? '—'}</div>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 shadow-sm">
          <div className="text-xs font-medium text-indigo-800">Sent Broadcasts</div>
          <div className="mt-1 text-2xl font-bold text-indigo-800">{overview?.sentCampaigns ?? '—'}</div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="text-xs font-medium text-emerald-800">Delivery Rate</div>
          <div className="mt-1 text-2xl font-bold text-emerald-800">
            {overview ? `${overview.overallDeliverySuccessRate}%` : '—'}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-zinc-500">Active Devices</div>
          <div className="mt-1 text-2xl font-bold text-zinc-900">{overview?.totalActiveDevices ?? '—'}</div>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="flex border-b border-zinc-200 text-sm font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('campaigns')}
          className={`pb-3 px-4 border-b-2 transition ${
            activeTab === 'campaigns'
              ? 'border-indigo-600 text-indigo-600 font-bold'
              : 'border-transparent text-zinc-500 hover:text-zinc-700'
          }`}
        >
          All Campaigns ({campaignsQuery.data?.total ?? 0})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('scheduled')}
          className={`pb-3 px-4 border-b-2 transition flex items-center gap-1.5 ${
            activeTab === 'scheduled'
              ? 'border-indigo-600 text-indigo-600 font-bold'
              : 'border-transparent text-zinc-500 hover:text-zinc-700'
          }`}
        >
          <CalendarClock className="h-4 w-4" />
          Scheduled & Recurring ({overview?.upcomingScheduled.length ?? 0})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`pb-3 px-4 border-b-2 transition flex items-center gap-1.5 ${
            activeTab === 'settings'
              ? 'border-indigo-600 text-indigo-600 font-bold'
              : 'border-transparent text-zinc-500 hover:text-zinc-700'
          }`}
        >
          <Settings className="h-4 w-4" />
          Settings
        </button>
      </div>

      {/* TAB 1: CAMPAIGNS DIRECTORY */}
      {activeTab === 'campaigns' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-white p-3.5 rounded-xl border border-zinc-200 shadow-sm">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={filters.search || ''}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))}
                placeholder="Search campaigns by name or title..."
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 pl-9 pr-3 py-1.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={filters.category || ''}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    category: (e.target.value as NotificationCategory) || undefined,
                    page: 1,
                  }))
                }
                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700"
              >
                <option value="">All Categories</option>
                <option value="GENERAL">General</option>
                <option value="IMPORTANT_ANNOUNCEMENT">Important Announcement</option>
                <option value="PROGRAMME_SCHEDULE">Programme Schedule</option>
                <option value="SESSION_REMINDER">Session Reminder</option>
                <option value="TRANSPORT">Transport</option>
                <option value="HELPDESK">Helpdesk</option>
                <option value="REGISTRATION">Registration</option>
                <option value="EMERGENCY">Emergency</option>
              </select>

              <select
                value={filters.status || ''}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    status: (e.target.value as CampaignStatus) || undefined,
                    page: 1,
                  }))
                }
                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700"
              >
                <option value="">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="SENDING">Sending</option>
                <option value="SENT">Sent</option>
                <option value="FAILED">Failed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          </div>

          {/* Campaigns Table */}
          <div className="max-h-[65vh] overflow-auto rounded-xl border border-zinc-200 bg-white shadow-sm">
            {campaignsQuery.isLoading ? (
              <div className="p-12 text-center text-xs text-zinc-500">
                <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mb-2" />
                <p>Loading notification campaigns...</p>
              </div>
            ) : campaigns.length === 0 ? (
              <div className="p-12 text-center text-zinc-500">
                <Bell className="mx-auto h-8 w-8 text-zinc-300 mb-2" />
                <p className="text-sm font-semibold text-zinc-700">No campaigns found</p>
                <p className="text-xs text-zinc-400 mt-1">
                  Create your first targeted push campaign using the "New Campaign" button above.
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[1050px] text-left text-xs">
                <thead className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50 font-semibold text-zinc-600 shadow-sm">
                  <tr>
                    <th className="px-4 py-3">Campaign</th>
                    <th className="px-4 py-3">Category & Channels</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Audience & Reach</th>
                    <th className="px-4 py-3">Scheduled / Sent</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700">
                  {campaigns.map((camp) => {
                    const statusColor =
                      camp.status === 'SENT'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : camp.status === 'SCHEDULED'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : camp.status === 'SENDING'
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        : camp.status === 'DRAFT'
                        ? 'bg-zinc-100 text-zinc-600 border-zinc-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200';

                    return (
                      <tr key={camp.id} className="hover:bg-zinc-50/50 transition">
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-zinc-900 text-sm">{camp.name}</div>
                          <div className="text-zinc-500 line-clamp-1 mt-0.5">{camp.title}</div>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex flex-col gap-1">
                            <span className="font-semibold text-zinc-800">{camp.category}</span>
                            <div className="flex gap-1">
                              {camp.channels.map((ch) => (
                                <span
                                  key={ch}
                                  className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-mono text-zinc-600"
                                >
                                  {ch}
                                </span>
                              ))}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${statusColor}`}
                          >
                            {camp.status}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-zinc-900">
                            {camp.actualRecipients > 0 ? camp.actualRecipients : camp.estimatedRecipients}{' '}
                            recipients
                          </div>
                          <div className="text-zinc-400 text-[11px]">
                            {camp.targetCriteria?.targetType || 'ALL'}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          {camp.sentAt ? (
                            <div className="min-w-44">
                              <div className="font-medium text-zinc-700">Sent {formatDateTime(camp.sentAt, timezone)}</div>
                              <div className="mt-0.5 text-[10px] text-zinc-400">{timezone}</div>
                            </div>
                          ) : camp.scheduledAt ? (
                            <div className="min-w-44">
                              <div className="font-semibold text-amber-800">Scheduled {formatDateTime(camp.scheduledAt, timezone)}</div>
                              <div className="mt-0.5 text-[10px] text-zinc-400">{timezone}</div>
                            </div>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Analytics Trigger */}
                            {(camp.status === 'SENT' || camp.status === 'SENDING' || camp.status === 'PARTIALLY_FAILED') && (
                              <button
                                type="button"
                                title="View Telemetry"
                                onClick={() => setSelectedAnalyticsCampaignId(camp.id)}
                                className="rounded p-1 text-indigo-600 hover:bg-indigo-50"
                              >
                                <Activity className="h-4 w-4" />
                              </button>
                            )}

                            {/* Broadcast Now */}
                            {(camp.status === 'DRAFT' || camp.status === 'SCHEDULED') && canSend && (
                              <button
                                type="button"
                                title="Broadcast Now"
                                onClick={() => void handleSendNow(camp)}
                                className="rounded p-1 text-emerald-600 hover:bg-emerald-50"
                              >
                                <Send className="h-4 w-4" />
                              </button>
                            )}

                            {/* Duplicate */}
                            {canCreate && (
                              <button
                                type="button"
                                title="Duplicate"
                                onClick={() => void handleDuplicateCampaign(camp)}
                                className="rounded p-1 text-zinc-500 hover:bg-zinc-100"
                              >
                                <Copy className="h-4 w-4" />
                              </button>
                            )}

                            {/* Cancel */}
                            {camp.status === 'SCHEDULED' && canCancel && (
                              <button
                                type="button"
                                title="Cancel Schedule"
                                onClick={() => void handleCancelCampaign(camp)}
                                className="rounded p-1 text-rose-600 hover:bg-rose-50"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SCHEDULED & RECURRING */}
      {activeTab === 'scheduled' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h3 className="font-bold text-sm text-zinc-900 mb-1">Upcoming Scheduled Dispatches</h3>
            <p className="text-xs text-zinc-500 mb-4">
              Autonomous background worker executes due campaigns every 15 seconds with transactional lease locks.
            </p>

            {overview?.upcomingScheduled.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                No campaigns currently queued for scheduled or recurring execution.
              </div>
            ) : (
              <div className="max-h-[55vh] divide-y divide-zinc-100 overflow-auto">
                {overview?.upcomingScheduled.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-sm text-zinc-900">{item.name}</div>
                      <div className="text-xs text-zinc-500 mt-0.5">
                        {item.title} · <span className="font-semibold text-zinc-700">{item.category}</span>
                      </div>
                    </div>
                    <div className="rounded-lg bg-amber-50 px-3 py-2 text-left sm:min-w-56 sm:text-right">
                      <div className="flex items-center gap-1 text-xs font-semibold text-amber-800 sm:justify-end">
                        <Clock className="h-3.5 w-3.5" />
                        <time dateTime={item.scheduledAt}>{formatDateTime(item.scheduledAt, timezone)}</time>
                      </div>
                      <div className="mt-0.5 text-[10px] text-zinc-500">
                        {timezone} · ~{item.estimatedRecipients} recipients
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODALS */}
      {composerOpen && (
        <NotificationComposerDialog
          initialCampaign={editingCampaign}
          templates={templates}
          timezone={activeConference?.timezone ?? 'UTC'}
          isSubmitting={campaignMutations.create.isPending || campaignMutations.update.isPending}
          onClose={() => {
            setComposerOpen(false);
            setEditingCampaign(null);
          }}
          onSubmit={handleCreateOrUpdateCampaign}
        />
      )}

      {selectedAnalyticsCampaignId && (
        <CampaignAnalyticsDialog
          analytics={
            campaigns.find((c) => c.id === selectedAnalyticsCampaignId)
              ? {
                  campaignId: selectedAnalyticsCampaignId,
                  name: campaigns.find((c) => c.id === selectedAnalyticsCampaignId)!.name,
                  status: campaigns.find((c) => c.id === selectedAnalyticsCampaignId)!.status,
                  targetedRecipients:
                    campaigns.find((c) => c.id === selectedAnalyticsCampaignId)!.actualRecipients ||
                    campaigns.find((c) => c.id === selectedAnalyticsCampaignId)!.estimatedRecipients,
                  eligibleRecipients:
                    campaigns.find((c) => c.id === selectedAnalyticsCampaignId)!.actualRecipients ||
                    campaigns.find((c) => c.id === selectedAnalyticsCampaignId)!.estimatedRecipients,
                  excludedRecipients: 0,
                  queuedDeliveries:
                    campaigns.find((c) => c.id === selectedAnalyticsCampaignId)!.actualRecipients,
                  providerAccepted:
                    campaigns.find((c) => c.id === selectedAnalyticsCampaignId)!.successfulDeliveries,
                  failedDeliveries:
                    campaigns.find((c) => c.id === selectedAnalyticsCampaignId)!.failedDeliveries,
                  inAppReadCount: 0,
                  channels: campaigns.find((c) => c.id === selectedAnalyticsCampaignId)!.channels,
                  channelBreakdown: {
                    PUSH: {
                      sent: campaigns.find((c) => c.id === selectedAnalyticsCampaignId)!.successfulDeliveries,
                      failed: campaigns.find((c) => c.id === selectedAnalyticsCampaignId)!.failedDeliveries,
                    },
                  },
                  recentDeliveries: [],
                }
              : undefined
          }
          isLoading={false}
          isRetrying={campaignMutations.retry.isPending}
          onClose={() => setSelectedAnalyticsCampaignId(null)}
          onRetry={() => void handleRetryFailed(selectedAnalyticsCampaignId)}
        />
      )}

      {templatesOpen && (
        <TemplateManagementDialog
          templates={templates}
          isLoading={templatesQuery.isLoading}
          onClose={() => setTemplatesOpen(false)}
          onCreate={async (input) => {
            await templateMutations.create.mutateAsync(input);
            notify('Template blueprint saved.');
          }}
          onUpdate={async (id, input) => {
            await templateMutations.update.mutateAsync({ id, input });
            notify('Template blueprint updated.');
          }}
          onDelete={async (id) => {
            await templateMutations.remove.mutateAsync(id);
            notify('Template deleted.');
          }}
        />
      )}

      {/* TAB 3: SETTINGS — PROGRAMME SESSION REMINDERS */}
      {activeTab === 'settings' && (
        <SessionRemindersSettingsPanel
          editionId={editionId}
          timezone={timezone}
          canManage={canManageSettings}
        />
      )}
    </div>
  );
}
