import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { hashPassword, signAccessToken } from '../../src/utils/auth';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/db';

describe('Events Management, Search & Seat Capacity API (integration)', () => {
  const app = createApp();
  let adminToken: string;
  let userToken: string;
  let regularUserId: string;

  const futureDate = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const pastDate = (daysAgo: number) =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await resetTestDatabase();
    const passwordHash = await hashPassword('Password123!');

    const admin = await prisma.user.create({
      data: {
        name: 'Admin User',
        email: 'admin@eventora.test',
        passwordHash,
        role: 'ADMIN'
      }
    });

    const user = await prisma.user.create({
      data: {
        name: 'Regular User',
        email: 'user@eventora.test',
        passwordHash,
        role: 'USER'
      }
    });

    regularUserId = user.id;
    adminToken = signAccessToken({ userId: admin.id, role: admin.role });
    userToken = signAccessToken({ userId: user.id, role: user.role });
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  describe('POST /api/events', () => {
    it('allows ADMIN to create an event and derives seatsAvailable from totalSeats', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-BLR-001',
          name: 'Bengaluru Indie Night',
          description: 'Live indie music showcase in Indiranagar.',
          venue: 'Indiranagar 100ft Club, Bengaluru',
          category: 'Music',
          dateTime: futureDate(10),
          ticketPrice: 799.5,
          totalSeats: 120,
          seatsAvailable: 999 // Attempted mass assignment must be ignored
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: 'EVT-BLR-001',
        name: 'Bengaluru Indie Night',
        venue: 'Indiranagar 100ft Club, Bengaluru',
        category: 'Music',
        ticketPrice: 799.5,
        totalSeats: 120,
        seatsAvailable: 120
      });
    });

    it('rejects event creation by normal USER (403) and unauthenticated callers (401)', async () => {
      const payload = {
        eventCode: 'EVT-UNAUTH-1',
        name: 'Unauthorized Event',
        venue: 'Test Venue',
        category: 'Music',
        dateTime: futureDate(5),
        ticketPrice: 500,
        totalSeats: 50
      };

      const unauthRes = await request(app).post('/api/events').send(payload);
      expect(unauthRes.status).toBe(401);

      const userRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(payload);
      expect(userRes.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409 Conflict', async () => {
      const payload = {
        eventCode: 'EVT-DUP-001',
        name: 'Tech Summit',
        venue: 'KTPO Whitefield',
        category: 'Technology',
        dateTime: futureDate(14),
        ticketPrice: 1499,
        totalSeats: 200
      };

      const first = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);
      expect(first.status).toBe(201);

      const duplicate = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...payload, name: 'Another Tech Summit' });
      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error.code).toBe('EVENT_CODE_ALREADY_EXISTS');
    });

    it('rejects invalid event data with 400 VALIDATION_ERROR', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: '',
          name: 'A',
          venue: '',
          category: 'Music',
          dateTime: 'not-a-date',
          ticketPrice: -100,
          totalSeats: 0
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/events and GET /api/events/:id', () => {
    it('lists only upcoming non-deleted events ordered by dateTime', async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'EVT-PAST-1',
            name: 'Past Concert',
            venue: 'Old Venue',
            category: 'Music',
            dateTime: new Date(pastDate(2)),
            ticketPrice: 500,
            totalSeats: 100,
            seatsAvailable: 100
          },
          {
            eventCode: 'EVT-DEL-1',
            name: 'Deleted Future Event',
            venue: 'Deleted Venue',
            category: 'Comedy',
            dateTime: new Date(futureDate(3)),
            ticketPrice: 300,
            totalSeats: 50,
            seatsAvailable: 50,
            deletedAt: new Date()
          },
          {
            eventCode: 'EVT-UP-2',
            name: 'Later Event',
            venue: 'Palace Grounds',
            category: 'Sports',
            dateTime: new Date(futureDate(10)),
            ticketPrice: 900,
            totalSeats: 300,
            seatsAvailable: 300
          },
          {
            eventCode: 'EVT-UP-1',
            name: 'Sooner Event',
            venue: 'Ranga Shankara',
            category: 'Theatre',
            dateTime: new Date(futureDate(2)),
            ticketPrice: 400,
            totalSeats: 80,
            seatsAvailable: 80
          }
        ]
      });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'EVT-UP-1',
        'EVT-UP-2'
      ]);
    });

    it('fetches single active event via GET /api/events/:id and returns 404 for deleted/missing', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-DETAIL-1',
          name: 'Detail Showcase',
          venue: 'Koramangala Arena',
          category: 'Technology',
          dateTime: new Date(futureDate(7)),
          ticketPrice: 1200,
          totalSeats: 100,
          seatsAvailable: 90
        }
      });

      const okRes = await request(app)
        .get(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(okRes.status).toBe(200);
      expect(okRes.body.event.eventCode).toBe('EVT-DETAIL-1');

      const missingRes = await request(app)
        .get('/api/events/00000000-0000-4000-8000-000000000099')
        .set('Authorization', `Bearer ${userToken}`);
      expect(missingRes.status).toBe(404);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'SRCH-1',
            name: 'Bengaluru Jazz Evening',
            venue: 'Chowdiah Memorial Hall',
            category: 'Music',
            dateTime: new Date(futureDate(5)),
            ticketPrice: 600,
            totalSeats: 100,
            seatsAvailable: 100
          },
          {
            eventCode: 'SRCH-2',
            name: 'AI Craftsmanship Conference',
            venue: 'Sheraton Grand Whitefield',
            category: 'Technology',
            dateTime: new Date(futureDate(15)),
            ticketPrice: 2500,
            totalSeats: 200,
            seatsAvailable: 200
          },
          {
            eventCode: 'SRCH-3',
            name: 'Friday Standup Special',
            venue: 'The Underground Comedy Club',
            category: 'Comedy',
            dateTime: new Date(futureDate(25)),
            ticketPrice: 450,
            totalSeats: 60,
            seatsAvailable: 60
          }
        ]
      });
    });

    it('filters by name, venue, category, date range, price range, and combined filters', async () => {
      const byName = await request(app)
        .get('/api/events/search?name=jazz')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['SRCH-1']);

      const byVenue = await request(app)
        .get('/api/events/search?venue=whitefield')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['SRCH-2']);

      const byCategory = await request(app)
        .get('/api/events/search?category=Comedy')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['SRCH-3']);

      const byPriceRange = await request(app)
        .get('/api/events/search?minPrice=400&maxPrice=700&sortBy=ticketPrice&sortOrder=asc')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPriceRange.status).toBe(200);
      expect(byPriceRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'SRCH-3',
        'SRCH-1'
      ]);

      const byDateRange = await request(app)
        .get(
          `/api/events/search?startDate=${encodeURIComponent(futureDate(10))}&endDate=${encodeURIComponent(futureDate(20))}`
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDateRange.status).toBe(200);
      expect(byDateRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['SRCH-2']);

      const combined = await request(app)
        .get('/api/events/search?category=Music&minPrice=500&maxPrice=1000&venue=chowdiah')
        .set('Authorization', `Bearer ${userToken}`);
      expect(combined.status).toBe(200);
      expect(combined.body.events).toHaveLength(1);
    });

    it('rejects invalid price ranges and invalid date ranges with 400', async () => {
      const badPrice = await request(app)
        .get('/api/events/search?minPrice=1000&maxPrice=200')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badPrice.status).toBe(400);

      const badDate = await request(app)
        .get(
          `/api/events/search?startDate=${encodeURIComponent(futureDate(20))}&endDate=${encodeURIComponent(futureDate(5))}`
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(badDate.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id, DELETE /api/events/:id, and POST /api/events/:id/add-seats', () => {
    it('updates event details, rejects duplicate code on update, and protects booked capacity', async () => {
      const e1 = await prisma.event.create({
        data: {
          eventCode: 'UPD-1',
          name: 'Original Name',
          venue: 'Venue A',
          category: 'Workshops',
          dateTime: new Date(futureDate(8)),
          ticketPrice: 500,
          totalSeats: 10,
          seatsAvailable: 4 // 6 seats already booked
        }
      });

      await prisma.event.create({
        data: {
          eventCode: 'UPD-2',
          name: 'Other Event',
          venue: 'Venue B',
          category: 'Music',
          dateTime: new Date(futureDate(9)),
          ticketPrice: 600,
          totalSeats: 20,
          seatsAvailable: 20
        }
      });

      const dupUpdate = await request(app)
        .put(`/api/events/${e1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'UPD-2' });
      expect(dupUpdate.status).toBe(409);

      const invalidCap = await request(app)
        .put(`/api/events/${e1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 5 }); // Less than 6 booked
      expect(invalidCap.status).toBe(409);
      expect(invalidCap.body.error.code).toBe('INVALID_CAPACITY');

      const validUpdate = await request(app)
        .put(`/api/events/${e1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Workshop', totalSeats: 15, ticketPrice: 750 });
      expect(validUpdate.status).toBe(200);
      expect(validUpdate.body.event).toMatchObject({
        name: 'Updated Workshop',
        totalSeats: 15,
        seatsAvailable: 9, // 15 - 6 booked
        ticketPrice: 750
      });
    });

    it('soft-deletes an event while preserving booking history in the database', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'DEL-HIST-1',
          name: 'Historical Event',
          venue: 'HSR Layout Studio',
          category: 'Workshops',
          dateTime: new Date(futureDate(6)),
          ticketPrice: 850,
          totalSeats: 40,
          seatsAvailable: 38
        }
      });

      const booking = await prisma.booking.create({
        data: {
          bookingReference: 'EVT-TEST-HIST01',
          userId: regularUserId,
          eventId: event.id,
          tickets: 2,
          unitPrice: 850,
          totalPrice: 1700,
          status: 'CANCELLED',
          cancelledAt: new Date()
        }
      });

      const userDel = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userDel.status).toBe(403);

      const adminDel = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminDel.status).toBe(200);

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listRes.body.events).toHaveLength(0);

      const persistedBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
        include: { event: true }
      });
      expect(persistedBooking).not.toBeNull();
      expect(persistedBooking!.event.name).toBe('Historical Event');
      expect(persistedBooking!.event.deletedAt).not.toBeNull();
    });

    it('adds seats atomically for ADMIN and rejects invalid seat counts or USER access', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'SEAT-1',
          name: 'Seat Expansion Event',
          venue: 'BIEC Bengaluru',
          category: 'Conferences',
          dateTime: new Date(futureDate(12)),
          ticketPrice: 1000,
          totalSeats: 50,
          seatsAvailable: 10
        }
      });

      const userRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 25 });
      expect(userRes.status).toBe(403);

      for (const badSeats of [0, -5, 2.5, 'ten', null]) {
        const badRes = await request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: badSeats });
        expect(badRes.status).toBe(400);
      }

      const okRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 25 });
      expect(okRes.status).toBe(200);
      expect(okRes.body.event).toMatchObject({
        totalSeats: 75,
        seatsAvailable: 35
      });
    });
  });
});
