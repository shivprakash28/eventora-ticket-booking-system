import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { hashPassword, signAccessToken } from '../../src/utils/auth';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/db';

describe('Bookings, Cancellation & Concurrency API (integration)', () => {
  const app = createApp();
  let adminToken: string;
  let userOneId: string;
  let userOneToken: string;
  let userTwoToken: string;

  const futureDate = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  const pastDate = (hoursAgo: number) =>
    new Date(Date.now() - hoursAgo * 60 * 60 * 1000);

  beforeEach(async () => {
    await resetTestDatabase();
    const passwordHash = await hashPassword('Password123!');

    const admin = await prisma.user.create({
      data: { name: 'Admin', email: 'admin@book.test', passwordHash, role: 'ADMIN' }
    });
    const u1 = await prisma.user.create({
      data: { name: 'User One', email: 'u1@book.test', passwordHash, role: 'USER' }
    });
    const u2 = await prisma.user.create({
      data: { name: 'User Two', email: 'u2@book.test', passwordHash, role: 'USER' }
    });

    userOneId = u1.id;
    adminToken = signAccessToken({ userId: admin.id, role: admin.role });
    userOneToken = signAccessToken({ userId: u1.id, role: u1.role });
    userTwoToken = signAccessToken({ userId: u2.id, role: u2.role });
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, calculates total price server-side, reduces seats, and persists booking', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'BK-101',
          name: 'Symphony Night',
          venue: 'Chowdiah Hall',
          category: 'Music',
          dateTime: futureDate(5),
          ticketPrice: 499.5,
          totalSeats: 50,
          seatsAvailable: 50
        }
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({
          tickets: 3,
          unitPrice: 1, // Must be ignored
          totalPrice: 1, // Must be ignored
          userId: '00000000-0000-4000-8000-000000000000', // Must be ignored
          status: 'CANCELLED' // Must be ignored
        });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        userId: userOneId,
        eventId: event.id,
        tickets: 3,
        unitPrice: 499.5,
        totalPrice: 1498.5,
        status: 'CONFIRMED'
      });
      expect(res.body.booking.bookingReference).toMatch(/^EVT-[A-Z0-9]+$/);
      expect(res.body.booking.bookedAt).toEqual(expect.any(String));

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent!.seatsAvailable).toBe(47);
    });

    it('rejects invalid ticket quantities without changing seatsAvailable', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'BK-VAL-1',
          name: 'Validation Event',
          venue: 'Test Hall',
          category: 'Workshops',
          dateTime: futureDate(4),
          ticketPrice: 300,
          totalSeats: 10,
          seatsAvailable: 10
        }
      });

      for (const badPayload of [
        {},
        { tickets: 0 },
        { tickets: -2 },
        { tickets: 1.5 },
        { tickets: '2' },
        { tickets: null }
      ]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userOneToken}`)
          .send(badPayload);
        expect(res.status).toBe(400);
      }

      const untouched = await prisma.event.findUnique({ where: { id: event.id } });
      expect(untouched!.seatsAvailable).toBe(10);
    });

    it('rejects insufficient seats, sold-out, past, deleted, nonexistent events, and unauthenticated calls', async () => {
      const lowSeatsEvent = await prisma.event.create({
        data: {
          eventCode: 'BK-LOW-1',
          name: 'Low Seats Event',
          venue: 'Venue',
          category: 'Music',
          dateTime: futureDate(4),
          ticketPrice: 200,
          totalSeats: 10,
          seatsAvailable: 2
        }
      });

      const soldOutEvent = await prisma.event.create({
        data: {
          eventCode: 'BK-SOLD-1',
          name: 'Sold Out Event',
          venue: 'Venue',
          category: 'Music',
          dateTime: futureDate(4),
          ticketPrice: 200,
          totalSeats: 10,
          seatsAvailable: 0
        }
      });

      const pastEvent = await prisma.event.create({
        data: {
          eventCode: 'BK-PAST-1',
          name: 'Past Event',
          venue: 'Venue',
          category: 'Music',
          dateTime: pastDate(1),
          ticketPrice: 200,
          totalSeats: 10,
          seatsAvailable: 10
        }
      });

      const deletedEvent = await prisma.event.create({
        data: {
          eventCode: 'BK-DEL-1',
          name: 'Deleted Event',
          venue: 'Venue',
          category: 'Music',
          dateTime: futureDate(4),
          ticketPrice: 200,
          totalSeats: 10,
          seatsAvailable: 10,
          deletedAt: new Date()
        }
      });

      const unauth = await request(app)
        .post(`/api/events/${lowSeatsEvent.id}/book`)
        .send({ tickets: 1 });
      expect(unauth.status).toBe(401);

      const tooMany = await request(app)
        .post(`/api/events/${lowSeatsEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });
      expect(tooMany.status).toBe(409);

      const soldOut = await request(app)
        .post(`/api/events/${soldOutEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 1 });
      expect(soldOut.status).toBe(409);

      const past = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 1 });
      expect(past.status).toBe(400);

      const deleted = await request(app)
        .post(`/api/events/${deletedEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 1 });
      expect(deleted.status).toBe(404);

      const missing = await request(app)
        .post('/api/events/00000000-0000-4000-8000-000000000099/book')
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 1 });
      expect(missing.status).toBe(404);

      const lowCheck = await prisma.event.findUnique({ where: { id: lowSeatsEvent.id } });
      expect(lowCheck!.seatsAvailable).toBe(2);
    });

    it('preserves historical booking price even if admin later changes event ticketPrice', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'BK-PRICE-1',
          name: 'Price Snapshot Event',
          venue: 'Koramangala Club',
          category: 'Comedy',
          dateTime: futureDate(6),
          ticketPrice: 500,
          totalSeats: 30,
          seatsAvailable: 30
        }
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });
      expect(bookRes.status).toBe(201);

      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 950 });

      const meRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.bookings).toHaveLength(1);
      expect(meRes.body.bookings[0]).toMatchObject({
        tickets: 2,
        unitPrice: 500,
        totalPrice: 1000
      });
    });

    it('rolls back seat decrement if booking creation fails inside the transaction', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'BK-ROLLBACK-1',
          name: 'Rollback Safety Event',
          venue: 'Indiranagar',
          category: 'Technology',
          dateTime: futureDate(6),
          ticketPrice: 800,
          totalSeats: 20,
          seatsAvailable: 20
        }
      });

      const origTransaction = prisma.$transaction.bind(prisma);
      const txSpy = vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn: unknown) => {
        if (typeof fn === 'function') {
          return origTransaction(async (tx) => {
            const proxyTx = new Proxy(tx, {
              get(target, prop) {
                if (prop === 'booking') {
                  return {
                    ...target.booking,
                    create: async () => {
                      throw new Error('Simulated DB failure after seat decrement');
                    }
                  };
                }
                return Reflect.get(target, prop);
              }
            });
            return fn(proxyTx);
          });
        }
        return origTransaction(fn as never);
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 4 });

      txSpy.mockRestore();

      expect(res.status).toBe(500);

      const after = await prisma.event.findUnique({ where: { id: event.id } });
      expect(after!.seatsAvailable).toBe(20);
      const count = await prisma.booking.count({ where: { eventId: event.id } });
      expect(count).toBe(0);
    });

    it('CONCURRENCY: allows only 1 winner when 2 users simultaneously book the last 2 seats', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'BK-CONC-1',
          name: 'High Demand Concert',
          venue: 'Palace Grounds',
          category: 'Music',
          dateTime: futureDate(7),
          ticketPrice: 1200,
          totalSeats: 2,
          seatsAvailable: 2
        }
      });

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userOneToken}`)
          .send({ tickets: 2 }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userTwoToken}`)
          .send({ tickets: 2 })
      ]);

      const statuses = [res1.status, res2.status].sort();
      expect(statuses).toEqual([201, 409]);

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent!.seatsAvailable).toBe(0);
      expect(updatedEvent!.seatsAvailable).toBeGreaterThanOrEqual(0);

      const confirmedCount = await prisma.booking.count({
        where: { eventId: event.id, status: 'CONFIRMED' }
      });
      expect(confirmedCount).toBe(1);
    });
  });

  describe('GET /api/bookings/me and POST /api/bookings/:id/cancel', () => {
    it('allows booking owner to cancel before event starts and restores seats once', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CN-101',
          name: 'Theatre Evening',
          venue: 'Ranga Shankara',
          category: 'Theatre',
          dateTime: futureDate(5),
          ticketPrice: 400,
          totalSeats: 20,
          seatsAvailable: 20
        }
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });
      const bookingId = bookRes.body.booking.id;

      // Another user cannot cancel
      const otherUserRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userTwoToken}`);
      expect(otherUserRes.status).toBe(403);

      // Owner cancels
      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('CANCELLED');
      expect(cancelRes.body.booking.cancelledAt).toEqual(expect.any(String));

      const afterCancel = await prisma.event.findUnique({ where: { id: event.id } });
      expect(afterCancel!.seatsAvailable).toBe(20);

      // Duplicate cancellation rejected and seats stay 20
      const dupCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(dupCancel.status).toBe(409);

      const afterDup = await prisma.event.findUnique({ where: { id: event.id } });
      expect(afterDup!.seatsAvailable).toBe(20);

      // History preserved in GET /api/bookings/me
      const myBookings = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(myBookings.status).toBe(200);
      expect(myBookings.body.bookings).toHaveLength(1);
      expect(myBookings.body.bookings[0].status).toBe('CANCELLED');
    });

    it('rejects cancellation after the event has started', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CN-PAST-1',
          name: 'Started Event',
          venue: 'Venue',
          category: 'Sports',
          dateTime: pastDate(1),
          ticketPrice: 500,
          totalSeats: 10,
          seatsAvailable: 8
        }
      });

      const booking = await prisma.booking.create({
        data: {
          bookingReference: 'EVT-PAST0001',
          userId: userOneId,
          eventId: event.id,
          tickets: 2,
          unitPrice: 500,
          totalPrice: 1000,
          status: 'CONFIRMED'
        }
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(res.status).toBe(400);

      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged!.seatsAvailable).toBe(8);
    });

    it('rolls back cancellation if seat restoration fails inside the transaction', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CN-ROLLBACK-1',
          name: 'Cancel Rollback Event',
          venue: 'Venue',
          category: 'Music',
          dateTime: futureDate(5),
          ticketPrice: 600,
          totalSeats: 10,
          seatsAvailable: 7
        }
      });

      const booking = await prisma.booking.create({
        data: {
          bookingReference: 'EVT-ROLL0001',
          userId: userOneId,
          eventId: event.id,
          tickets: 3,
          unitPrice: 600,
          totalPrice: 1800,
          status: 'CONFIRMED'
        }
      });

      const origTransaction = prisma.$transaction.bind(prisma);
      const txSpy = vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn: unknown) => {
        if (typeof fn === 'function') {
          return origTransaction(async (tx) => {
            const proxyTx = new Proxy(tx, {
              get(target, prop) {
                if (prop === 'event') {
                  return {
                    ...target.event,
                    update: async () => {
                      throw new Error('Simulated DB failure during seat restoration');
                    }
                  };
                }
                return Reflect.get(target, prop);
              }
            });
            return fn(proxyTx);
          });
        }
        return origTransaction(fn as never);
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      txSpy.mockRestore();

      expect(res.status).toBe(500);

      const persisted = await prisma.booking.findUnique({ where: { id: booking.id } });
      expect(persisted!.status).toBe('CONFIRMED');
      const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfter!.seatsAvailable).toBe(7);
    });

    it('CONCURRENCY: prevents double seat restoration on simultaneous cancellation requests', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CN-CONC-1',
          name: 'Concurrent Cancel Event',
          venue: 'Stadium',
          category: 'Sports',
          dateTime: futureDate(4),
          ticketPrice: 700,
          totalSeats: 10,
          seatsAvailable: 10
        }
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id;

      const [c1, c2] = await Promise.all([
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userOneToken}`),
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userOneToken}`)
      ]);

      expect([c1.status, c2.status].sort()).toEqual([200, 409]);

      const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfter!.seatsAvailable).toBe(10);
    });

    it('keeps bookings consistent when admin deletes an event with confirmed bookings', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CN-DEL-CONS',
          name: 'Event About To Be Deleted',
          venue: 'Bengaluru',
          category: 'Workshops',
          dateTime: futureDate(5),
          ticketPrice: 500,
          totalSeats: 10,
          seatsAvailable: 10
        }
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });
      expect(bookRes.status).toBe(201);

      const delRes = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const meRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.bookings).toHaveLength(1);
      expect(meRes.body.bookings[0].status).toBe('CANCELLED');
      expect(meRes.body.bookings[0].event.isDeleted).toBe(true);

      const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfter!.seatsAvailable).toBe(10);
    });
  });
});
