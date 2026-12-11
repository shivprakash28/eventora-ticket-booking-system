import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { getEnv } from '../config/env';
import { AuthTokenPayload } from '../types/auth';

const BCRYPT_SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function signAccessToken(
  payload: AuthTokenPayload,
  expiresInOverride?: SignOptions['expiresIn']
): string {
  const env = getEnv();
  const expiresIn = expiresInOverride ?? (env.JWT_EXPIRES_IN as SignOptions['expiresIn']);
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn });
}

export function verifyAccessToken(token: string): AuthTokenPayload {
  const env = getEnv();
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (typeof decoded !== 'object' || decoded === null || !('userId' in decoded) || !('role' in decoded)) {
    throw new Error('Malformed token payload');
  }
  return {
    userId: String(decoded.userId),
    role: decoded.role as AuthTokenPayload['role']
  };
}
