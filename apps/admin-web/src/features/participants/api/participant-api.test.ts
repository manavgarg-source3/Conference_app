import { afterEach, describe, expect, it, vi } from 'vitest';
import { participantApi } from './participant-api';
import * as clientModule from '@/lib/api/client';

describe('participantApi', () => {
  const token = 'test-bearer-token';
  const conferenceId = '550e8400-e29b-41d4-a716-446655440000';
  const membershipId = '660e8400-e29b-41d4-a716-446655440001';

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('list', () => {
    it('constructs correct URL with query parameters and Authorization header', async () => {
      const mockResponse = {
        participants: [
          {
            participantId: 'u-1',
            membershipId: 'm-1',
            registrationId: 'REG-001',
            name: 'Alice',
            email: 'alice@example.com',
            affiliation: 'MIT',
            designation: 'Fellow',
            department: 'CS',
            country: 'USA',
            participantCategory: 'RESEARCHER',
            membershipStatus: 'ACTIVE' as const,
            accountStatus: 'ACTIVE' as const,
            activationStatus: 'ACTIVATED' as const,
            createdAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        pagination: { page: 2, limit: 10, total: 15, totalPages: 2 },
      };

      const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue(mockResponse);

      const result = await participantApi.list(token, conferenceId, {
        page: 2,
        limit: 10,
        search: 'Alice',
        category: 'RESEARCHER',
        membershipStatus: 'ACTIVE',
        accountStatus: 'ACTIVE',
        activationStatus: 'ACTIVATED',
        registeredFrom: '2026-01-01',
        registeredTo: '2026-01-31',
        sortBy: 'name',
        sortOrder: 'asc',
      });

      expect(result).toEqual(mockResponse);
      expect(spy).toHaveBeenCalledWith(
        expect.stringContaining(`/admin/conferences/${conferenceId}/participants?`),
        expect.objectContaining({
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        }),
      );

      const callUrl = spy.mock.calls[0][0];
      expect(callUrl).toContain('page=2');
      expect(callUrl).toContain('limit=10');
      expect(callUrl).toContain('search=Alice');
      expect(callUrl).toContain('category=RESEARCHER');
      expect(callUrl).toContain('membershipStatus=ACTIVE');
      expect(callUrl).toContain('sortBy=name');
      expect(callUrl).toContain('sortOrder=asc');
    });

    it('omits undefined or empty filter parameters from query string', async () => {
      const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue({
        participants: [],
        pagination: { page: 1, limit: 25, total: 0, totalPages: 0 },
      });

      await participantApi.list(token, conferenceId, {
        search: '   ', // whitespace only should be trimmed and omitted
        category: '',
      });

      const callUrl = spy.mock.calls[0][0];
      expect(callUrl).toBe(`/admin/conferences/${conferenceId}/participants`);
    });
  });

  describe('detail', () => {
    it('fetches participant detail by conferenceEditionId and membershipId', async () => {
      const mockRecord = {
        participantId: 'u-1',
        membershipId,
        registrationId: 'REG-001',
        name: 'Alice',
        email: 'alice@example.com',
        affiliation: null,
        designation: null,
        department: null,
        country: null,
        participantCategory: 'STUDENT',
        membershipStatus: 'ACTIVE' as const,
        accountStatus: 'ACTIVE' as const,
        activationStatus: 'ACTIVATED' as const,
        createdAt: '2026-01-01T00:00:00.000Z',
      };

      const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue({ participant: mockRecord });

      const result = await participantApi.detail(token, conferenceId, membershipId);

      expect(result).toEqual(mockRecord);
      expect(spy).toHaveBeenCalledWith(
        `/admin/conferences/${conferenceId}/participants/${membershipId}`,
        expect.objectContaining({
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        }),
      );
    });
  });

  describe('create', () => {
    it('sends trimmed and normalized payload to create participant endpoint', async () => {
      const input = {
        name: '  Bob Smith  ',
        email: '  bob@example.com  ',
        registrationId: 'reg-002',
        participantCategory: 'DELEGATE',
        phone: '  +91 9876543210  ',
        affiliation: '  Oxford  ',
        designation: '',
      };

      const mockResult = {
        participantId: 'u-2',
        membershipId: 'm-2',
        registrationId: 'REG-002',
        name: 'Bob Smith',
        email: 'bob@example.com',
        participantCategory: 'DELEGATE',
        membershipStatus: 'PENDING' as const,
        invitationDeliveryStatus: 'SENT' as const,
      };

      const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue(mockResult);

      const result = await participantApi.create(token, conferenceId, input);

      expect(result).toEqual(mockResult);
      expect(spy).toHaveBeenCalledWith(
        `/admin/conferences/${conferenceId}/participants`,
        expect.objectContaining({
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            name: 'Bob Smith',
            email: 'bob@example.com',
            registrationId: 'REG-002',
            participantCategory: 'DELEGATE',
            phone: '+91 9876543210',
            affiliation: 'Oxford',
          }),
        }),
      );
    });
  });
});

