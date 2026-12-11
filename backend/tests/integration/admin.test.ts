import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { hashPassword, signAccessToken } from '../../src/utils/auth';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/db';

describe('Admin routes & OpenAPI documentation (integration)', () => {
  const app = createApp();
  let adminToken: string;
  let userToken: string;
  let userId: string;

  const futureDate = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  beforeEach(async () => {
    await resetTestDatabase();
    const passwordHash = await hashPassword('Password123!');

    const admin = await prisma.user.create({
      data: { name: 'Admin', email: 'admin@docs.test', passwordHash, role: 'ADMIN' }
    });
    const user = await prisma.user.create({
      data: { name: 'User', email: 'user@docs.test', passwordHash, role: 'USER' }
    });

    userId = user.id;
    adminToken = signAccessToken({ userId: admin.id, role: admin.role });
    userToken = signAccessToken({ userId: user.id, role: user.role });
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('serves OpenAPI specification at GET /api/docs.json', async () => {
    const res = await request(app).get('/api/docs.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/events/{id}/book']).toBeDefined();
  });

  it('returns real database analytics and full admin event list only to ADMIN', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'ADM-ANA-1',
        name: 'Analytics Event',
        venue: 'Bengaluru',
        category: 'Technology',
        dateTime: futureDate(5),
        ticketPrice: 1000,
        totalSeats: 20,
        seatsAvailable: 17
      }
    });

    await prisma.booking.create({
      data: {
        bookingReference: 'EVT-ANA001',
        userId,
        eventId: event.id,
        tickets: 3,
        unitPrice: 1000,
        totalPrice: 3000,
        status: 'CONFIRMED'
      }
    });

    const userRes = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userRes.status).toBe(403);

    const adminRes = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.analytics).toMatchObject({
      totalEvents: 1,
      upcomingEvents: 1,
      confirmedBookings: 1,
      ticketsBooked: 3,
      totalAvailableSeats: 17,
      bookingValue: 3000
    });

    const eventsRes = await request(app)
      .get('/api/admin/events')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(eventsRes.status).toBe(200);
    expect(eventsRes.body.events).toHaveLength(1);
  });
});
