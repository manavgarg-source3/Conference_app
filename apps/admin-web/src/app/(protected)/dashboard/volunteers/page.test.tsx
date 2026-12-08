import { beforeEach, describe, expect, it, vi } from 'vitest';
import VolunteersPage from './page';
import { redirect } from 'next/navigation';

vi.mock('next/navigation', () => ({
  redirect: vi.fn((destination: string) => {
    throw new Error(`redirect:${destination}`);
  }),
}));

describe('VolunteersPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('redirects the volunteer route to the dashboard', () => {
    expect(() => VolunteersPage()).toThrow('redirect:/dashboard');
    expect(redirect).toHaveBeenCalledWith('/dashboard');
  });
});
