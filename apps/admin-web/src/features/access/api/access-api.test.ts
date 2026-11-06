import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '@/lib/api/client';
import { accessApi } from './access-api';

vi.mock('@/lib/api/client', () => ({
  apiRequest: vi.fn(),
}));

describe('accessApi', () => {
  const token = 'mock-jwt-token';
  const editionId = 'edition-conf-1';
  const membershipId = 'membership-user-1';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls listUsers with query parameters', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ items: [], pagination: { total: 0 } });

    await accessApi.listUsers(token, editionId, {
      q: 'John',
      role: 'ATTENDEE',
      status: 'ACTIVE',
      page: 2,
      limit: 25,
    });

    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/edition-conf-1/access/users?q=John&role=ATTENDEE&status=ACTIVE&page=2&limit=25',
      {
        headers: { Authorization: 'Bearer mock-jwt-token' },
      }
    );
  });

  it('calls getUserDetail with membership ID', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({
      membership: { id: membershipId },
      user: { id: 'u1' },
    });

    const result = await accessApi.getUserDetail(token, editionId, membershipId);

    expect(apiRequest).toHaveBeenCalledWith(
      `/admin/conferences/${editionId}/access/users/${membershipId}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    expect(result.membership.id).toBe(membershipId);
  });

  it('calls listRoles endpoint', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce([{ id: 'r1', code: 'ORGANIZER' }]);

    const roles = await accessApi.listRoles(token, editionId);

    expect(apiRequest).toHaveBeenCalledWith(
      `/admin/conferences/${editionId}/access/roles`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    expect(roles).toHaveLength(1);
  });

  it('calls getPermissionCatalog endpoint', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ all: [], categories: [] });

    await accessApi.getPermissionCatalog(token, editionId);

    expect(apiRequest).toHaveBeenCalledWith(
      `/admin/conferences/${editionId}/access/permissions`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
  });

  it('calls getEffectivePermissions endpoint', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({
      effectivePermissions: ['participant.read'],
      inheritedPermissions: ['participant.read'],
      overrides: { granted: [], denied: [] },
    });

    const result = await accessApi.getEffectivePermissions(token, editionId, membershipId);

    expect(apiRequest).toHaveBeenCalledWith(
      `/admin/conferences/${editionId}/access/users/${membershipId}/effective-permissions`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    expect(result.effectivePermissions).toEqual(['participant.read']);
  });

  it('calls previewUserPermissions with POST body', async () => {
    const payload = { roleCodes: ['SPEAKER'], overrides: [{ permissionCode: 'speaker.read', effect: 'GRANT' as const }] };
    vi.mocked(apiRequest).mockResolvedValueOnce({
      currentEffective: [],
      proposedEffective: ['speaker.read'],
      newlyGranted: ['speaker.read'],
      newlyDenied: [],
      inheritedFromRoles: [],
    });

    await accessApi.previewUserPermissions(token, editionId, membershipId, payload);

    expect(apiRequest).toHaveBeenCalledWith(
      `/admin/conferences/${editionId}/access/users/${membershipId}/permission-preview`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
  });

  it('calls updateUserRoles with PUT body', async () => {
    const payload = { roleCodes: ['ORGANIZER'], reason: 'Promoted to organizer' };
    vi.mocked(apiRequest).mockResolvedValueOnce({ success: true });

    await accessApi.updateUserRoles(token, editionId, membershipId, payload);

    expect(apiRequest).toHaveBeenCalledWith(
      `/admin/conferences/${editionId}/access/users/${membershipId}/roles`,
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
  });

  it('calls updateUserPermissionOverrides with PUT body', async () => {
    const payload = {
      overrides: [
        { permissionCode: 'session.create', effect: 'GRANT' as const, reason: 'Special chair dispensation' },
        { permissionCode: 'audit.read', effect: 'DENY' as const },
      ],
    };
    vi.mocked(apiRequest).mockResolvedValueOnce({ success: true });

    await accessApi.updateUserPermissionOverrides(token, editionId, membershipId, payload);

    expect(apiRequest).toHaveBeenCalledWith(
      `/admin/conferences/${editionId}/access/users/${membershipId}/permission-overrides`,
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
  });
});
