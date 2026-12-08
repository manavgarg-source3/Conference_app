import { beforeEach, describe, expect, it, vi } from 'vitest';
import VolunteerDetailPage from './page';
import { redirect } from 'next/navigation';

vi.mock('next/navigation', () => ({
  redirect: vi.fn((destination: string) => {
    throw new Error(`redirect:${destination}`);
  }),
}));

describe('VolunteerDetailPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('redirects volunteer detail routes to the dashboard', () => {
    expect(() => VolunteerDetailPage()).toThrow('redirect:/dashboard');
    expect(redirect).toHaveBeenCalledWith('/dashboard');
  });
});
