import { afterEach, describe, expect, it, vi } from 'vitest';
import { speakerApi } from './speaker-api';
import * as clientModule from '@/lib/api/client';

describe('speakerApi', () => {
  const token = 'test-token';
  const conferenceId = '550e8400-e29b-41d4-a716-446655440000';
  const speakerId = '770e8400-e29b-41d4-a716-446655440002';

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('list', () => {
    it('constructs correct query parameters and Authorization header', async () => {
      const mockResponse = {
        speakers: [
          {
            id: 's-1',
            membershipId: 'm-1',
            conferenceEditionId: conferenceId,
            displayName: 'Prof. Alice',
            name: 'Alice Turing',
            email: 'alice@example.com',
            registrationId: 'SPK-001',
            membershipStatus: 'ACTIVE',
            bio: 'Bio text',
            designation: 'Professor',
            affiliation: 'Cambridge',
            department: 'CS',
            country: 'UK',
            expertise: ['Cryptography'],
            websiteUrl: 'https://alice.example.com',
            photoUrl: null,
            status: 'CONFIRMED' as const,
            internalNotes: 'Private notes',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        pagination: { page: 1, limit: 25, total: 1, totalPages: 1 },
      };

      const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue(mockResponse);

      const result = await speakerApi.list(token, conferenceId, {
        page: 1,
        limit: 25,
        search: 'Alice',
        status: 'CONFIRMED',
        country: 'UK',
        sortBy: 'displayName',
        sortOrder: 'asc',
      });

      expect(result).toEqual(mockResponse);
      expect(spy).toHaveBeenCalledWith(
        expect.stringContaining(`/admin/conferences/${conferenceId}/speakers?`),
        expect.objectContaining({
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        }),
      );
    });
  });

  describe('detail', () => {
    it('calls the detail endpoint with the speaker ID', async () => {
      const mockSpeaker = {
        id: speakerId,
        membershipId: 'm-1',
        conferenceEditionId: conferenceId,
        displayName: 'Dr. Turing',
        name: 'Alan Turing',
        email: 'alan@example.com',
        registrationId: 'SPK-100',
        membershipStatus: 'ACTIVE',
        bio: 'Bio',
        designation: 'Fellow',
        affiliation: 'Cambridge',
        department: 'Math',
        country: 'UK',
        expertise: ['Logic'],
        websiteUrl: null,
        photoUrl: null,
        status: 'CONFIRMED' as const,
        internalNotes: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      };

      const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue({ speaker: mockSpeaker });

      const result = await speakerApi.detail(token, conferenceId, speakerId);
      expect(result).toEqual(mockSpeaker);
      expect(spy).toHaveBeenCalledWith(
        `/admin/conferences/${conferenceId}/speakers/${speakerId}`,
        expect.objectContaining({
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        }),
      );
    });
  });

  describe('eligibleMembers', () => {
    it('calls the eligible-members endpoint', async () => {
      const mockMembers = [
        {
          membershipId: 'm-10',
          userId: 'u-10',
          name: 'Bob',
          email: 'bob@example.com',
          registrationId: 'REG-10',
          membershipStatus: 'ACTIVE',
          affiliation: 'Stanford',
          designation: 'Postdoc',
        },
      ];

      const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue({ members: mockMembers });

      const result = await speakerApi.eligibleMembers(token, conferenceId, 'Bob');
      expect(result).toEqual(mockMembers);
      expect(spy).toHaveBeenCalledWith(
        `/admin/conferences/${conferenceId}/speakers/eligible-members?search=Bob`,
        expect.objectContaining({
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        }),
      );
    });
  });

  describe('createFromMember', () => {
    it('submits create from member payload', async () => {
      const mockSpeaker = {
        id: speakerId,
        membershipId: 'm-1',
        conferenceEditionId: conferenceId,
        displayName: 'Speaker Alice',
        name: 'Alice',
        email: 'alice@example.com',
        registrationId: 'REG-1',
        membershipStatus: 'ACTIVE',
        bio: null,
        designation: null,
        affiliation: null,
        department: null,
        country: null,
        expertise: [],
        websiteUrl: null,
        photoUrl: null,
        status: 'DRAFT' as const,
        internalNotes: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      };

      const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue({ speaker: mockSpeaker });

      const result = await speakerApi.createFromMember(token, conferenceId, {
        membershipId: 'm-1',
        displayName: 'Speaker Alice',
        status: 'DRAFT',
      });

      expect(result).toEqual(mockSpeaker);
      expect(spy).toHaveBeenCalledWith(
        `/admin/conferences/${conferenceId}/speakers`,
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ membershipId: 'm-1', displayName: 'Speaker Alice', status: 'DRAFT' }),
        }),
      );
    });
  });

  describe('transitionStatus', () => {
    it('submits status transition payload', async () => {
      const mockSpeaker = {
        id: speakerId,
        membershipId: 'm-1',
        conferenceEditionId: conferenceId,
        displayName: 'Speaker Alice',
        name: 'Alice',
        email: 'alice@example.com',
        registrationId: 'REG-1',
        membershipStatus: 'ACTIVE',
        bio: null,
        designation: null,
        affiliation: null,
        department: null,
        country: null,
        expertise: [],
        websiteUrl: null,
        photoUrl: null,
        status: 'INVITED' as const,
        internalNotes: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      };

      const spy = vi.spyOn(clientModule, 'apiRequest').mockResolvedValue({ speaker: mockSpeaker });

      const result = await speakerApi.transitionStatus(token, conferenceId, speakerId, {
        status: 'INVITED',
        reason: 'Formally invited',
      });

      expect(result).toEqual(mockSpeaker);
      expect(spy).toHaveBeenCalledWith(
        `/admin/conferences/${conferenceId}/speakers/${speakerId}/status`,
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ status: 'INVITED', reason: 'Formally invited' }),
        }),
      );
    });
  });
});

