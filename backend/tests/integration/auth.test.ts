import express from 'express';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { authenticate, requireRole } from '../../src/middleware/auth';
import { errorHandler } from '../../src/middleware/errorHandler';
import { hashPassword, signAccessToken } from '../../src/utils/auth';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/db';

describe('Authentication & RBAC API (integration)', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user, hashes password in DB, and returns JWT without passwordHash', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Aarav Mehta',
        email: 'Aarav@Example.com',
        password: 'Password123!'
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: 'Aarav Mehta',
        email: 'aarav@example.com',
        role: 'USER'
      });
      expect(res.body.user.passwordHash).toBeUndefined();

      const dbUser = await prisma.user.findUnique({
        where: { email: 'aarav@example.com' }
      });
      expect(dbUser).not.toBeNull();
      expect(dbUser!.passwordHash).not.toBe('Password123!');
      expect(dbUser!.role).toBe('USER');
    });

    it('rejects duplicate email registration (case-insensitive) with 409', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Aarav Mehta',
        email: 'aarav@example.com',
        password: 'Password123!'
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Aarav Two',
        email: 'AARAV@example.com',
        password: 'Password123!'
      });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    it('rejects invalid email and weak/missing password with 400', async () => {
      const badEmail = await request(app).post('/api/auth/register').send({
        name: 'Test User',
        email: 'not-an-email',
        password: 'Password123!'
      });
      expect(badEmail.status).toBe(400);
      expect(badEmail.body.error.code).toBe('VALIDATION_ERROR');

      const shortPass = await request(app).post('/api/auth/register').send({
        name: 'Test User',
        email: 'valid@example.com',
        password: '123'
      });
      expect(shortPass.status).toBe(400);
      expect(shortPass.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('prevents privilege escalation when role=ADMIN is passed during public registration', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'Password123!',
        role: 'ADMIN'
      });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('USER');

      const dbUser = await prisma.user.findUnique({
        where: { email: 'sneaky@example.com' }
      });
      expect(dbUser!.role).toBe('USER');
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in a registered user and returns a valid JWT', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Priya Nair',
        email: 'priya@example.com',
        password: 'Password123!'
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'PRIYA@example.com',
        password: 'Password123!'
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: 'Priya Nair',
        email: 'priya@example.com',
        role: 'USER'
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rejects incorrect password and nonexistent email with 401', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Priya Nair',
        email: 'priya@example.com',
        password: 'Password123!'
      });

      const wrongPass = await request(app).post('/api/auth/login').send({
        email: 'priya@example.com',
        password: 'WrongPassword1!'
      });
      expect(wrongPass.status).toBe(401);
      expect(wrongPass.body.error.code).toBe('INVALID_CREDENTIALS');

      const noUser = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'Password123!'
      });
      expect(noUser.status).toBe(401);
      expect(noUser.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('JWT authentication & GET /api/auth/me', () => {
    it('returns current user profile for a valid JWT', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Rohan Das',
        email: 'rohan@example.com',
        password: 'Password123!'
      });

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${reg.body.token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.user).toMatchObject({
        email: 'rohan@example.com',
        name: 'Rohan Das',
        role: 'USER'
      });
      expect(meRes.body.user.passwordHash).toBeUndefined();
    });

    it('rejects missing, malformed, invalid, and expired JWTs with 401', async () => {
      const missing = await request(app).get('/api/auth/me');
      expect(missing.status).toBe(401);
      expect(missing.body.error.code).toBe('AUTHENTICATION_REQUIRED');

      const invalid = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.token.here');
      expect(invalid.status).toBe(401);
      expect(invalid.body.error.code).toBe('INVALID_TOKEN');

      const expiredToken = signAccessToken({ userId: '00000000-0000-4000-8000-000000000001', role: 'USER' }, '-1s');
      const expired = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expired.status).toBe(401);
      expect(expired.body.error.code).toBe('TOKEN_EXPIRED');
    });
  });

  describe('Role-Based Access Control middleware', () => {
    it('blocks USER from ADMIN routes with 403 and allows ADMIN with 200', async () => {
      const adminOnlyApp = express();
      adminOnlyApp.get('/admin-test', authenticate, requireRole('ADMIN'), (_req, res) => {
        res.status(200).json({ ok: true });
      });
      adminOnlyApp.use(errorHandler);

      const userPasswordHash = await hashPassword('Password123!');
      const regularUser = await prisma.user.create({
        data: {
          name: 'Normal User',
          email: 'user@example.com',
          passwordHash: userPasswordHash,
          role: 'USER'
        }
      });
      const adminUser = await prisma.user.create({
        data: {
          name: 'Admin User',
          email: 'admin@example.com',
          passwordHash: userPasswordHash,
          role: 'ADMIN'
        }
      });

      const userToken = signAccessToken({ userId: regularUser.id, role: regularUser.role });
      const adminToken = signAccessToken({ userId: adminUser.id, role: adminUser.role });

      const userRes = await request(adminOnlyApp)
        .get('/admin-test')
        .set('Authorization', `Bearer ${userToken}`);
      expect(userRes.status).toBe(403);
      expect(userRes.body.error.code).toBe('FORBIDDEN');

      const adminRes = await request(adminOnlyApp)
        .get('/admin-test')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body).toEqual({ ok: true });
    });
  });
});
