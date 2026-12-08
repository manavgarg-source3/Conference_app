import { afterEach, describe, expect, it, vi } from 'vitest';
import { programmeApi } from './programme-api';
import * as clientModule from '@/lib/api/client';

describe('programmeApi', () => {
  const token = 'test-token';
  const editionId = '550e8400-e29b-41d4-a716-446655440000';
  const sessionId = '770e8400-e29b-41d4-a716-446655440001';

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls getOverview with proper endpoint and headers', async () => {
    const mockOverview = {
      timezone: 'Asia/Kolkata',
      totalSessions: 10,
      draftSessions: 2,
      scheduledSessions: 5,
      publishedSessions: 3,
      cancelledSessions: 0,
      tracksCount: 3,
      venuesCount: 2,
      roomsCount: 4,
    };
    const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue(mockOverview);

    const result = await programmeApi.getOverview(token, editionId);
    expect(result).toEqual(mockOverview);
    expect(spy).toHaveBeenCalledWith(
      `/admin/conferences/${editionId}/programme/overview`,
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
  });

  it('calls listSessions with query parameters', async () => {
    const mockData = {
      sessions: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    };
    const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue(mockData);

    const result = await programmeApi.listSessions(token, editionId, {
      page: 1,
      limit: 20,
      q: 'Quantum',
      venueId: '660e8400-e29b-41d4-a716-446655440009',
      status: 'SCHEDULED',
    });

    expect(result).toEqual(mockData);
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining('venueId=660e8400-e29b-41d4-a716-446655440009'),
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('calls createSession with JSON payload', async () => {
    const mockCreated = { id: sessionId, title: 'New Keynote' };
    const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue(mockCreated);

    const result = await programmeApi.createSession(token, editionId, {
      title: 'New Keynote',
      sessionType: 'KEYNOTE',
      status: 'DRAFT',
    });

    expect(result).toEqual(mockCreated);
    expect(spy).toHaveBeenCalledWith(
      `/admin/conferences/${editionId}/programme/sessions`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ title: 'New Keynote', sessionType: 'KEYNOTE', status: 'DRAFT' }),
      }),
    );
  });

  it('calls assignSpeaker to add speaker to session', async () => {
    const mockRes = { id: 'assignment-1' };
    const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue(mockRes);

    const result = await programmeApi.assignSpeaker(token, editionId, sessionId, {
      speakerProfileId: 'speaker-1',
      role: 'PRESENTER',
      isModerator: false,
    });

    expect(result).toEqual(mockRes);
    expect(spy).toHaveBeenCalledWith(
      `/admin/conferences/${editionId}/programme/sessions/${sessionId}/speakers`,
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('calls transitionStatus with status and reason', async () => {
    const mockRes = { id: sessionId, status: 'PUBLISHED' };
    const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue(mockRes);

    const result = await programmeApi.transitionStatus(token, editionId, sessionId, 'PUBLISHED', 'Ready for public');
    expect(result).toEqual(mockRes);
    expect(spy).toHaveBeenCalledWith(
      `/admin/conferences/${editionId}/programme/sessions/${sessionId}/status`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ status: 'PUBLISHED', reason: 'Ready for public' }),
      }),
    );
  });
});

