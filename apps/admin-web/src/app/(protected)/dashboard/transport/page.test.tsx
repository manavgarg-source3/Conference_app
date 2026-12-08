import { beforeEach, describe, expect, it, vi } from 'vitest';
import TransportPage from './page';
import { redirect } from 'next/navigation';

vi.mock('next/navigation', () => ({
  redirect: vi.fn((destination: string) => {
    throw new Error(`redirect:${destination}`);
  }),
}));

describe('TransportPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('redirects the retired transport route to the dashboard', () => {
    expect(() => TransportPage()).toThrow('redirect:/dashboard');
    expect(redirect).toHaveBeenCalledWith('/dashboard');
  });
});
