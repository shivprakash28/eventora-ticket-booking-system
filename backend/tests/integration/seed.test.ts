import { BookingStatus, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/config/prisma';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/db';
import { resolveSeedConfig, seedDatabase } from '../../prisma/seed';

const PROD_ENV: NodeJS.ProcessEnv = {
  NODE_ENV: 'production',
  SEED_ADMIN_NAME: 'Production Admin',
  SEED_ADMIN_EMAIL: 'ops-admin@eventora.example.com',
  SEED_ADMIN_PASSWORD: 'Prod!Admin#2026$Strong',
  SEED_DEMO_EMAIL: 'demo.guest@eventora.example.com',
  SEED_DEMO_PASSWORD: 'Prod!Demo#2026$Strong'
};

describe('Database seed script (development & production safety)', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectTestDatabase();
  });

  it('requires SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, and SEED_DEMO_PASSWORD in production', () => {
    expect(() =>
      resolveSeedConfig({
        NODE_ENV: 'production',
        SEED_ADMIN_PASSWORD: PROD_ENV.SEED_ADMIN_PASSWORD,
        SEED_DEMO_PASSWORD: PROD_ENV.SEED_DEMO_PASSWORD
      })
    ).toThrow(/SEED_ADMIN_EMAIL/i);

    expect(() =>
      resolveSeedConfig({
        NODE_ENV: 'production',
        SEED_ADMIN_EMAIL: PROD_ENV.SEED_ADMIN_EMAIL,
        SEED_DEMO_PASSWORD: PROD_ENV.SEED_DEMO_PASSWORD
      })
    ).toThrow(/SEED_ADMIN_PASSWORD/i);

    expect(() =>
      resolveSeedConfig({
        NODE_ENV: 'production',
        SEED_ADMIN_EMAIL: PROD_ENV.SEED_ADMIN_EMAIL,
        SEED_ADMIN_PASSWORD: PROD_ENV.SEED_ADMIN_PASSWORD
      })
    ).toThrow(/SEED_DEMO_PASSWORD/i);
  });

  it('rejects weak passwords and development fallback passwords in production', () => {
    expect(() =>
      resolveSeedConfig({
        ...PROD_ENV,
        SEED_ADMIN_PASSWORD: 'short'
      })
    ).toThrow(/password/i);

    expect(() =>
      resolveSeedConfig({
        ...PROD_ENV,
        SEED_ADMIN_PASSWORD: 'Admin@Eventora2026'
      })
    ).toThrow(/password/i);

    expect(() =>
      resolveSeedConfig({
        ...PROD_ENV,
        SEED_DEMO_PASSWORD: 'Demo@Eventora2026'
      })
    ).toThrow(/password/i);
  });

  it('rejects matching admin and demo email addresses in production', () => {
    expect(() =>
      resolveSeedConfig({
        ...PROD_ENV,
        SEED_DEMO_EMAIL: PROD_ENV.SEED_ADMIN_EMAIL
      })
    ).toThrow(/distinct|different|same/i);
  });

  it('seeds 16 events, 3 sample bookings, admin and demo user with bcrypt hashes in production', async () => {
    const result = await seedDatabase(prisma, PROD_ENV);

    expect(result.eventsSeeded).toBe(16);

    const [eventCount, bookingCount, admin, demo] = await Promise.all([
      prisma.event.count(),
      prisma.booking.count(),
      prisma.user.findUnique({ where: { email: PROD_ENV.SEED_ADMIN_EMAIL!.toLowerCase() } }),
      prisma.user.findUnique({ where: { email: PROD_ENV.SEED_DEMO_EMAIL!.toLowerCase() } })
    ]);

    expect(eventCount).toBe(16);
    expect(bookingCount).toBe(3);
    expect(admin?.role).toBe(Role.ADMIN);
    expect(demo?.role).toBe(Role.USER);
    expect(admin?.passwordHash).not.toBe(PROD_ENV.SEED_ADMIN_PASSWORD);
    expect(demo?.passwordHash).not.toBe(PROD_ENV.SEED_DEMO_PASSWORD);
    await expect(
      bcrypt.compare(PROD_ENV.SEED_ADMIN_PASSWORD!, admin!.passwordHash)
    ).resolves.toBe(true);
    await expect(
      bcrypt.compare(PROD_ENV.SEED_DEMO_PASSWORD!, demo!.passwordHash)
    ).resolves.toBe(true);
  });

  it('preserves existing seatsAvailable, dateTime, soft-deletes, and bookings on repeated production seeding', async () => {
    await seedDatabase(prisma, PROD_ENV);

    const targetEvent = await prisma.event.findUniqueOrThrow({
      where: { eventCode: 'EVT-BLR-MUS-01' }
    });
    const customDate = new Date('2028-06-15T14:00:00.000Z');
    await prisma.event.update({
      where: { id: targetEvent.id },
      data: {
        seatsAvailable: 42,
        dateTime: customDate
      }
    });

    const softDeletedTarget = await prisma.event.findUniqueOrThrow({
      where: { eventCode: 'EVT-BLR-TEC-02' }
    });
    const deletedAt = new Date('2026-05-01T10:00:00.000Z');
    await prisma.event.update({
      where: { id: softDeletedTarget.id },
      data: { deletedAt }
    });

    await prisma.booking.update({
      where: { bookingReference: 'EVT-DEMO-UP01' },
      data: {
        status: BookingStatus.CANCELLED,
        cancelledAt: new Date('2026-05-02T10:00:00.000Z')
      }
    });

    await seedDatabase(prisma, PROD_ENV);

    const [reloadedEvent, reloadedDeleted, reloadedBooking] = await Promise.all([
      prisma.event.findUniqueOrThrow({ where: { id: targetEvent.id } }),
      prisma.event.findUniqueOrThrow({ where: { id: softDeletedTarget.id } }),
      prisma.booking.findUniqueOrThrow({ where: { bookingReference: 'EVT-DEMO-UP01' } })
    ]);

    expect(reloadedEvent.seatsAvailable).toBe(42);
    expect(reloadedEvent.dateTime.toISOString()).toBe(customDate.toISOString());
    expect(reloadedDeleted.deletedAt?.toISOString()).toBe(deletedAt.toISOString());
    expect(reloadedBooking.status).toBe(BookingStatus.CANCELLED);
  });

  it('never automatically promotes an existing normal USER to ADMIN', async () => {
    const existingHash = await bcrypt.hash('ExistingUser!2026', 10);
    await prisma.user.create({
      data: {
        name: 'Normal User',
        email: PROD_ENV.SEED_ADMIN_EMAIL!.toLowerCase(),
        passwordHash: existingHash,
        role: Role.USER
      }
    });

    await expect(seedDatabase(prisma, PROD_ENV)).rejects.toThrow(/ADMIN|promote|USER/i);

    const userAfter = await prisma.user.findUniqueOrThrow({
      where: { email: PROD_ENV.SEED_ADMIN_EMAIL!.toLowerCase() }
    });
    expect(userAfter.role).toBe(Role.USER);
    expect(userAfter.passwordHash).toBe(existingHash);
  });

  it('preserves an existing ADMIN account and never resets its password or name in production', async () => {
    const originalAdminHash = await bcrypt.hash('Existing!Admin#2026', 10);
    await prisma.user.create({
      data: {
        name: 'Original Ops Admin',
        email: PROD_ENV.SEED_ADMIN_EMAIL!.toLowerCase(),
        passwordHash: originalAdminHash,
        role: Role.ADMIN
      }
    });

    await seedDatabase(prisma, PROD_ENV);

    const adminAfter = await prisma.user.findUniqueOrThrow({
      where: { email: PROD_ENV.SEED_ADMIN_EMAIL!.toLowerCase() }
    });
    expect(adminAfter.role).toBe(Role.ADMIN);
    expect(adminAfter.name).toBe('Original Ops Admin');
    expect(adminAfter.passwordHash).toBe(originalAdminHash);
  });

  it('rolls back the entire seed transaction if an error occurs mid-seed', async () => {
    const failingPrisma = new Proxy(prisma, {
      get(target, prop, receiver) {
        if (prop === '$transaction') {
          return async (
            fn: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<unknown>
          ) => {
            return target.$transaction(async (tx) => {
              const wrappedTx = new Proxy(tx, {
                get(txTarget, txProp, txReceiver) {
                  if (txProp === 'booking') {
                    return {
                      upsert: async () => {
                        throw new Error('Simulated mid-seed failure');
                      }
                    };
                  }
                  return Reflect.get(txTarget, txProp, txReceiver);
                }
              });
              return fn(wrappedTx);
            });
          };
        }
        return Reflect.get(target, prop, receiver);
      }
    });

    await expect(seedDatabase(failingPrisma, PROD_ENV)).rejects.toThrow('Simulated mid-seed failure');

    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.event.count()).toBe(0);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('keeps existing development seeding functionality intact when NODE_ENV=development', async () => {
    const result = await seedDatabase(prisma, { NODE_ENV: 'development' });
    expect(result.eventsSeeded).toBe(16);

    const [eventCount, bookingCount, admin, demo] = await Promise.all([
      prisma.event.count(),
      prisma.booking.count(),
      prisma.user.findUnique({ where: { email: 'admin@eventora.local' } }),
      prisma.user.findUnique({ where: { email: 'ananya@eventora.local' } })
    ]);

    expect(eventCount).toBe(16);
    expect(bookingCount).toBe(3);
    expect(admin?.role).toBe(Role.ADMIN);
    expect(demo?.role).toBe(Role.USER);
  });
});
