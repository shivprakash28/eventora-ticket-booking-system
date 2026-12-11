import { prisma } from '../../src/config/prisma';
import { assertTestDatabaseUrl } from '../setup';

export async function resetTestDatabase(): Promise<void> {
  assertTestDatabaseUrl(process.env.DATABASE_URL);
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Booking", "Event", "User" RESTART IDENTITY CASCADE;'
  );
}

export async function disconnectTestDatabase(): Promise<void> {
  await prisma.$disconnect();
}
