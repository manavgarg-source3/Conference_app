'use client';

import { useState, useEffect } from 'react';
import {
  X,
  Send,
  Calendar,
  Layers,
  Users,
  Smartphone,
  Eye,
  Check,
  AlertCircle,
  FileText,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { AudiencePreviewPanel } from './audience-preview-panel';
import { useAudiencePreviewMutation, useNotificationTestSend } from '../hooks/use-notifications';
import type {
  CampaignRecord,
  CreateCampaignInput,
  NotificationCategory,
  NotificationChannel,
  TargetCriteria,
  RecurringConfig,
  NotificationTemplateRecord,
} from '../api/notification-types';
import { isoToLocalDateTime, localDateTimeToIso } from '@/features/programme/utils/programme-time';

interface NotificationComposerDialogProps {
  initialCampaign?: CampaignRecord | null;
  templates: NotificationTemplateRecord[];
  timezone: string;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (input: CreateCampaignInput, sendNow: boolean) => Promise<void>;
}

export function NotificationComposerDialog({
  initialCampaign,
  templates,
  timezone,
  isSubmitting,
  onClose,
  onSubmit,
}: NotificationComposerDialogProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Content state
  const [name, setName] = useState(initialCampaign?.name || '');
  const [category, setCategory] = useState<NotificationCategory>(
    initialCampaign?.category || 'GENERAL'
  );
  const [priority, setPriority] = useState<'NORMAL' | 'HIGH' | 'URGENT'>(
    initialCampaign?.priority || 'NORMAL'
  );
  const [title, setTitle] = useState(initialCampaign?.title || '');
  const [body, setBody] = useState(initialCampaign?.body || '');
  const [actionButtonText, setActionButtonText] = useState(
    initialCampaign?.actionButtonText || ''
  );
  const [actionButtonUrl, setActionButtonUrl] = useState(
    initialCampaign?.actionButtonUrl || ''
  );
  const [deepLinkRoute, setDeepLinkRoute] = useState(initialCampaign?.deepLink || '');
  const [imageUrl, setImageUrl] = useState(initialCampaign?.mediaUrl || '');

  // Channels state
  const [channels, setChannels] = useState<NotificationChannel[]>(
    initialCampaign?.channels || ['PUSH', 'IN_APP']
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');

  // Audience targeting state
  const [targetType, setTargetType] = useState<TargetCriteria['targetType']>(
    initialCampaign?.targetCriteria?.targetType || 'ALL'
  );
  const [rolesInput, setRolesInput] = useState<string>(
    initialCampaign?.targetCriteria?.roles?.join(', ') || ''
  );
  const [categoriesInput, setCategoriesInput] = useState<string>(
    initialCampaign?.targetCriteria?.participantCategories?.join(', ') || ''
  );
  const [registrationIdsInput, setRegistrationIdsInput] = useState<string>(
    initialCampaign?.targetCriteria?.registrationIds?.join(', ') || ''
  );
  const [excludeOptedOut, setExcludeOptedOut] = useState<boolean>(
    initialCampaign?.targetCriteria?.excludeOptedOut !== false
  );

  // Scheduling state
  const [dispatchMode, setDispatchMode] = useState<'NOW' | 'SCHEDULE' | 'RECURRING'>('NOW');
  const [scheduledAt, setScheduledAt] = useState<string>('');
  const [recurringFreq, setRecurringFreq] = useState<'DAILY' | 'WEEKLY' | 'CUSTOM'>('DAILY');
  const [recurringIntervalDays, setRecurringIntervalDays] = useState<number>(1);
  const [recurringEndDate, setRecurringEndDate] = useState<string>('');
  const [recurringMaxExecutions, setRecurringMaxExecutions] = useState<number>(10);

  // Error state
  const [validationError, setValidationError] = useState<string | null>(null);

  // Audience preview mutation
  const audienceMutation = useAudiencePreviewMutation(initialCampaign?.conferenceEditionId);
  const testSendMutation = useNotificationTestSend(initialCampaign?.conferenceEditionId);
  const [testSendSuccess, setTestSendSuccess] = useState<string | null>(null);

  // Build target criteria object
  const buildTargetCriteria = (): TargetCriteria => {
    const criteria: TargetCriteria = {
      targetType,
      excludeOptedOut,
    };
    if (targetType === 'ROLES' && rolesInput.trim()) {
      criteria.roles = rolesInput.split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (targetType === 'PARTICIPANT_CATEGORIES' && categoriesInput.trim()) {
      criteria.participantCategories = categoriesInput.split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (targetType === 'REGISTRATION_IDS' && registrationIdsInput.trim()) {
      criteria.registrationIds = registrationIdsInput.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return criteria;
  };

  // Trigger audience calculation whenever Step 3 is activated
  useEffect(() => {
    if (step === 3) {
      const criteria = buildTargetCriteria();
      audienceMutation.mutate({ criteria, sampleLimit: 10 });
    }
  }, [step, targetType, rolesInput, categoriesInput, registrationIdsInput, excludeOptedOut]);

  // Handle template selection
  const handleApplyTemplate = (tplId: string) => {
    setSelectedTemplateId(tplId);
    if (!tplId) return;
    const tpl = templates.find((t) => t.id === tplId);
    if (tpl) {
      setTitle(tpl.title);
      setBody(tpl.body);
      setCategory(tpl.category);
      setPriority(tpl.defaultPriority);
      if (tpl.deepLink) setDeepLinkRoute(tpl.deepLink);
    }
  };

  const toggleChannel = (channel: NotificationChannel) => {
    setChannels((prev) =>
      prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel]
    );
  };

  const handleTestSend = async () => {
    if (!title.trim() || !body.trim()) {
      setValidationError('Please specify title and body before testing.');
      return;
    }
    setTestSendSuccess(null);
    try {
      const res = await testSendMutation.mutateAsync({
        title,
        body,
        category,
        priority,
        deepLinkRoute: deepLinkRoute || undefined,
        actionButtonText: actionButtonText || undefined,
        actionButtonUrl: actionButtonUrl || undefined,
      });
      setTestSendSuccess(
        `Test push sent! Reached ${res.activeDevicesReached} active devices and logged to In-App Inbox.`
      );
    } catch (err: any) {
      setValidationError(err?.message || 'Test send failed.');
    }
  };

  const handleFinalSubmit = async (sendImmediately: boolean) => {
    setValidationError(null);
    if (!name.trim()) {
      setValidationError('Campaign name is required.');
      setStep(1);
      return;
    }
    if (!title.trim() || !body.trim()) {
      setValidationError('Notification title and body are required.');
      setStep(1);
      return;
    }
    if (channels.length === 0) {
      setValidationError('Please select at least one delivery channel.');
      setStep(2);
      return;
    }

    let scheduledInstant: string | undefined;
    try {
      if (dispatchMode !== 'NOW') {
        if (!scheduledAt) throw new Error('Choose a date and time for the campaign.');
        scheduledInstant = localDateTimeToIso(scheduledAt, timezone);
        if (new Date(scheduledInstant).getTime() <= Date.now()) {
          throw new Error('Choose a future date and time.');
        }
      }
    } catch (error) {
      setValidationError(error instanceof Error ? error.message : 'Choose a valid schedule date and time.');
      setStep(5);
      return;
    }

    let recurringConfig: RecurringConfig | undefined;
    if (dispatchMode === 'RECURRING') {
      try {
        recurringConfig = {
          frequency: recurringFreq,
          intervalDays: recurringFreq === 'CUSTOM' ? recurringIntervalDays : undefined,
          startDate: scheduledInstant ?? new Date().toISOString(),
          endDate: recurringEndDate
            ? localDateTimeToIso(`${recurringEndDate}T23:59`, timezone)
            : undefined,
          maxExecutions: recurringMaxExecutions,
          executedCount: 0,
        };
      } catch (error) {
        setValidationError(error instanceof Error ? error.message : 'Choose a valid recurring end date.');
        setStep(5);
        return;
      }
    }

    const payload: CreateCampaignInput = {
      name,
      title,
      body,
      category,
      priority,
      channels,
      actionButtonText: actionButtonText || undefined,
      actionButtonUrl: actionButtonUrl || undefined,
      imageUrl: imageUrl || undefined,
      deepLinkRoute: deepLinkRoute || undefined,
      targetCriteria: buildTargetCriteria(),
      scheduledAt: scheduledInstant,
      timezone,
      recurringConfig,
      sendNow: sendImmediately,
    };

    await onSubmit(payload, sendImmediately);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-zinc-900">
                {initialCampaign ? 'Edit Notification Campaign' : 'Notification Campaign Composer'}
              </h2>
              <p className="text-xs text-zinc-500">
                Targeted push broadcast, variable interpolation, and multichannel dispatch
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Wizard Stepper Tabs */}
        <div className="mt-4 flex border-b border-zinc-200 text-xs font-semibold">
          {[
            { num: 1, label: '1. Content & Basics' },
            { num: 2, label: '2. Channels & Blueprint' },
            { num: 3, label: '3. Audience Targeting' },
            { num: 4, label: '4. Device Previews & Test' },
            { num: 5, label: '5. Dispatch & Schedule' },
          ].map((item) => (
            <button
              key={item.num}
              type="button"
              onClick={() => setStep(item.num as any)}
              className={`flex-1 py-2.5 text-center transition border-b-2 ${
                step === item.num
                  ? 'border-indigo-600 text-indigo-600 font-bold'
                  : 'border-transparent text-zinc-500 hover:text-zinc-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Validation Alert */}
        {validationError && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{validationError}</span>
          </div>
        )}

        {/* STEP 1: CONTENT & BASICS */}
        {step === 1 && (
          <div className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Campaign Identifier</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Day 1 Keynote Opening Alert"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Notification Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NotificationCategory)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  <option value="GENERAL">General</option>
                  <option value="IMPORTANT_ANNOUNCEMENT">Important Announcement</option>
                  <option value="PROGRAMME_SCHEDULE">Programme Schedule</option>
                  <option value="SESSION_REMINDER">Session Reminder</option>
                  <option value="REGISTRATION">Registration</option>
                  <option value="PAYMENT">Payment</option>
                  <option value="HELPDESK">Helpdesk</option>
                  <option value="TRANSPORT">Transport</option>
                  <option value="VENUE">Venue</option>
                  <option value="CERTIFICATE">Certificate</option>
                  <option value="EMERGENCY">Emergency (Bypasses opt-outs)</option>
                  <option value="CUSTOM">Custom</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Priority Level</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  <option value="NORMAL">Normal Priority</option>
                  <option value="HIGH">High Priority (Heads-up banner)</option>
                  <option value="URGENT">Urgent (Immediate loud sound / overrides mute)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Push Title <span className="text-zinc-400 font-normal">({'{'}{'{'}participantName{'}'}{'}'} supported)</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. {{participantName}}, Keynote begins in 15 minutes"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-zinc-700">Notification Message Body</label>
                <span className="text-[11px] text-zinc-400">{body.length} characters</span>
              </div>
              <textarea
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your push notification and in-app inbox message here..."
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-100">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Action Button Text (Optional)</label>
                <input
                  type="text"
                  value={actionButtonText}
                  onChange={(e) => setActionButtonText(e.target.value)}
                  placeholder="e.g. View Session or View Ticket"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Action Button URL (Optional)</label>
                <input
                  type="text"
                  value={actionButtonUrl}
                  onChange={(e) => setActionButtonUrl(e.target.value)}
                  placeholder="https://conference.org/live"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Deep Link Route (Mobile App)</label>
                <input
                  type="text"
                  value={deepLinkRoute}
                  onChange={(e) => setDeepLinkRoute(e.target.value)}
                  placeholder="e.g. sessions/123 or announcements/456"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Image URL (Rich Notification)</label>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://assets.conference.org/banner.jpg"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: CHANNELS & TEMPLATES */}
        {step === 2 && (
          <div className="mt-5 space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">
                Multichannel Dispatch Selection
              </label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { id: 'PUSH', label: 'Push Notification', desc: 'FCM mobile push' },
                  { id: 'IN_APP', label: 'In-App Inbox', desc: 'Notification center' },
                  { id: 'EMAIL', label: 'Email Broadcast', desc: 'Email digest' },
                  { id: 'SMS', label: 'SMS Alert', desc: 'Urgent mobile SMS' },
                ].map((ch) => {
                  const isSelected = channels.includes(ch.id as any);
                  return (
                    <div
                      key={ch.id}
                      onClick={() => toggleChannel(ch.id as any)}
                      className={`cursor-pointer rounded-xl border p-4 transition ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/50 shadow-sm'
                          : 'border-zinc-200 bg-white hover:border-zinc-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-zinc-900">{ch.label}</span>
                        <div
                          className={`h-4 w-4 rounded-full border flex items-center justify-center ${
                            isSelected
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-zinc-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="h-2.5 w-2.5" />}
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-zinc-500">{ch.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Template Blueprint Picker */}
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/50 p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-indigo-600" />
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                    Apply Saved Notification Blueprint
                  </span>
                </div>
                {selectedTemplateId && (
                  <button
                    type="button"
                    onClick={() => handleApplyTemplate('')}
                    className="text-xs text-indigo-600 hover:underline"
                  >
                    Clear template
                  </button>
                )}
              </div>

              <select
                value={selectedTemplateId}
                onChange={(e) => handleApplyTemplate(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="">— Choose a template to prefill content —</option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.category})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* STEP 3: AUDIENCE TARGETING */}
        {step === 3 && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="md:col-span-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Target Audience Category</label>
                  <select
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value as any)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  >
                    <option value="ALL">All Conference Members</option>
                    <option value="ROLES">Specific Roles (e.g. Speakers, Organizers)</option>
                    <option value="PARTICIPANT_CATEGORIES">Participant Categories (VIP, Student, Delegate)</option>
                    <option value="REGISTRATION_IDS">Specific Registration IDs</option>
                  </select>
                </div>

                {targetType === 'ROLES' && (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Role Codes (Comma-separated)</label>
                    <input
                      type="text"
                      value={rolesInput}
                      onChange={(e) => setRolesInput(e.target.value)}
                      placeholder="e.g. SPEAKER, CHAIR, VIP"
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>
                )}

                {targetType === 'PARTICIPANT_CATEGORIES' && (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Participant Categories (Comma-separated)</label>
                    <input
                      type="text"
                      value={categoriesInput}
                      onChange={(e) => setCategoriesInput(e.target.value)}
                      placeholder="e.g. Student, Regular, VIP, Press"
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>
                )}

                {targetType === 'REGISTRATION_IDS' && (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Registration IDs (Comma-separated)</label>
                    <input
                      type="text"
                      value={registrationIdsInput}
                      onChange={(e) => setRegistrationIdsInput(e.target.value)}
                      placeholder="e.g. REG-001, REG-002"
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>
                )}

                {/* Preference Opt-Out Checkbox */}
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={excludeOptedOut}
                      onChange={(e) => setExcludeOptedOut(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-600"
                    />
                    <div>
                      <span className="text-xs font-bold text-zinc-900">Enforce Participant Opt-Out Preferences</span>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Respect participant notifications toggles configured in the mobile app. (Emergency broadcasts override this automatically).
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Authoritative Live Preview Panel */}
              <div className="md:col-span-6">
                <AudiencePreviewPanel
                  preview={audienceMutation.data || null}
                  isLoading={audienceMutation.isPending}
                  error={audienceMutation.error instanceof Error ? audienceMutation.error.message : null}
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: DEVICE PREVIEWS & TEST SEND */}
        {step === 4 && (
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Android Mockup */}
              <div className="rounded-2xl border border-zinc-300 bg-zinc-900 p-4 text-white shadow-lg">
                <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-3 border-b border-zinc-800 pb-2">
                  <span>Android Notification Banner</span>
                  <span className="font-mono">now</span>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-white font-bold text-xs">
                    C
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <div className="text-xs font-bold text-zinc-100 truncate">{title || 'Notification Title'}</div>
                    <div className="text-xs text-zinc-300 line-clamp-2 mt-0.5">{body || 'Message body text...'}</div>
                    {actionButtonText && (
                      <div className="mt-2.5 inline-block rounded bg-zinc-800 px-2 py-1 text-[11px] font-semibold text-indigo-400 border border-zinc-700">
                        {actionButtonText}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* iOS Banner Mockup */}
              <div className="rounded-2xl border border-zinc-200 bg-zinc-100 p-4 shadow-lg text-zinc-900">
                <div className="flex items-center justify-between text-[11px] text-zinc-500 mb-3 border-b border-zinc-200 pb-2">
                  <span>iOS Lock Screen Notification</span>
                  <span className="font-mono">now</span>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold text-xs shadow-sm">
                    C
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <div className="text-xs font-bold text-zinc-900 truncate">{title || 'Notification Title'}</div>
                    <div className="text-xs text-zinc-700 line-clamp-2 mt-0.5">{body || 'Message body text...'}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Test Send to Admin */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-zinc-900">Test Notification on Your Device</h4>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Sends an immediate test push to all your registered devices without disturbing participants.
                </p>
                {testSendSuccess && (
                  <p className="mt-1.5 text-xs font-semibold text-emerald-700">{testSendSuccess}</p>
                )}
              </div>
              <button
                type="button"
                disabled={testSendMutation.isPending}
                onClick={() => void handleTestSend()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition disabled:opacity-50 shrink-0"
              >
                <Smartphone className="h-3.5 w-3.5" />
                {testSendMutation.isPending ? 'Sending...' : 'Send Test Notification'}
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: DISPATCH & SCHEDULE */}
        {step === 5 && (
          <div className="mt-5 space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">
                Execution Method
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  { id: 'NOW', label: 'Broadcast Now', desc: 'Dispatches immediately to all eligible devices' },
                  { id: 'SCHEDULE', label: 'Schedule for Later', desc: 'Execute automatically at a specific time' },
                  { id: 'RECURRING', label: 'Recurring Campaign', desc: 'Repeat automatically on interval' },
                ].map((mode) => {
                  const isSelected = dispatchMode === mode.id;
                  return (
                    <div
                      key={mode.id}
                      onClick={() => setDispatchMode(mode.id as any)}
                      className={`cursor-pointer rounded-xl border p-4 transition ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/50 shadow-sm'
                          : 'border-zinc-200 bg-white hover:border-zinc-300'
                      }`}
                    >
                      <div className="font-bold text-sm text-zinc-900">{mode.label}</div>
                      <p className="mt-1 text-xs text-zinc-500">{mode.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {dispatchMode !== 'NOW' && (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Scheduled date & time ({timezone})
                  </label>
                  <input
                    type="datetime-local"
                    min={isoToLocalDateTime(new Date().toISOString(), timezone)}
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                {dispatchMode === 'RECURRING' && (
                  <div className="grid grid-cols-3 gap-3 pt-3 border-t border-zinc-200">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">Repeat Frequency</label>
                      <select
                        value={recurringFreq}
                        onChange={(e) => setRecurringFreq(e.target.value as any)}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
                      >
                        <option value="DAILY">Daily</option>
                        <option value="WEEKLY">Weekly</option>
                        <option value="CUSTOM">Custom Interval</option>
                      </select>
                    </div>

                    {recurringFreq === 'CUSTOM' && (
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">Interval (Days)</label>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={recurringIntervalDays}
                          onChange={(e) => setRecurringIntervalDays(Number(e.target.value))}
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">Max Executions</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={recurringMaxExecutions}
                        onChange={(e) => setRecurringMaxExecutions(Number(e.target.value))}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Wizard Navigation Footer */}
        <div className="mt-8 flex items-center justify-between border-t border-zinc-100 pt-4">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((prev) => (prev - 1) as any)}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Back
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>

            {step < 5 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => (prev + 1) as any)}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleFinalSubmit(false)}
                  className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 shadow-sm"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleFinalSubmit(dispatchMode === 'NOW')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm transition disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {dispatchMode === 'NOW' ? 'Broadcast Now' : 'Schedule Campaign'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
