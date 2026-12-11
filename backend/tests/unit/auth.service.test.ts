import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  signAccessToken,
  verifyAccessToken,
  verifyPassword
} from '../../src/utils/auth';

describe('Auth utilities (password hashing & JWT)', () => {
  it('hashes a password and verifies matching vs non-matching passwords', async () => {
    const plain = 'Craftsperson#2026';
    const hash = await hashPassword(plain);

    expect(hash).not.toBe(plain);
    expect(hash.startsWith('$2')).toBe(true);
    await expect(verifyPassword(plain, hash)).resolves.toBe(true);
    await expect(verifyPassword('WrongPassword1', hash)).resolves.toBe(false);
  });

  it('signs and verifies an access token payload', () => {
    const token = signAccessToken({ userId: 'user-123', role: 'USER' });
    const decoded = verifyAccessToken(token);

    expect(decoded.userId).toBe('user-123');
    expect(decoded.role).toBe('USER');
  });

  it('rejects expired JWTs with TokenExpiredError', () => {
    const expiredToken = signAccessToken({ userId: 'user-123', role: 'USER' }, '-1s');
    expect(() => verifyAccessToken(expiredToken)).toThrow(/expired/i);
  });

  it('rejects tampered or malformed JWTs', () => {
    expect(() => verifyAccessToken('not.a.valid.jwt')).toThrow();
  });
});
