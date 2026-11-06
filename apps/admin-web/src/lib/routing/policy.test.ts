import { describe, expect, it } from 'vitest';
import { isProtectedPath, isValidReturnPath } from './policy';

describe('route policy', () => {
  it('identifies dashboard routes as protected and login as public', () => {
    expect(isProtectedPath('/dashboard')).toBe(true);
    expect(isProtectedPath('/dashboard/participants')).toBe(true);
    expect(isProtectedPath('/login')).toBe(false);
    expect(isProtectedPath('/unauthorized')).toBe(false);
  });

  describe('isValidReturnPath', () => {
    it('accepts safe relative paths', () => {
      expect(isValidReturnPath('/dashboard')).toBe(true);
      expect(isValidReturnPath('/dashboard/participants')).toBe(true);
      expect(isValidReturnPath('/dashboard/participants?page=2&sort=name')).toBe(true);
      expect(isValidReturnPath('/dashboard/settings#general')).toBe(true);
    });

    it('rejects protocol-relative and absolute URLs', () => {
      expect(isValidReturnPath('//evil.com')).toBe(false);
      expect(isValidReturnPath('//evil.com/dashboard')).toBe(false);
      expect(isValidReturnPath('https://evil.com')).toBe(false);
      expect(isValidReturnPath('http://localhost:4000')).toBe(false);
      expect(isValidReturnPath('javascript:alert(1)')).toBe(false);
    });

    it('rejects backslash bypasses and path injection', () => {
      expect(isValidReturnPath('/\\evil.com')).toBe(false);
      expect(isValidReturnPath('\\evil.com')).toBe(false);
      expect(isValidReturnPath('/dashboard\\settings')).toBe(false);
      expect(isValidReturnPath('/dashboard:settings')).toBe(false);
    });

    it('rejects empty or non-string inputs', () => {
      expect(isValidReturnPath('')).toBe(false);
      expect(isValidReturnPath('   ')).toBe(false);
      expect(isValidReturnPath(null)).toBe(false);
      expect(isValidReturnPath(undefined)).toBe(false);
    });
  });
});
