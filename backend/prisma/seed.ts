import path from 'node:path';
import { BookingStatus, Prisma, PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

const DEV_DEFAULT_ADMIN_EMAIL = 'admin@eventora.local';
const DEV_DEFAULT_ADMIN_PASSWORD = 'Admin@Eventora2026';
const DEV_DEFAULT_DEMO_EMAIL = 'ananya@eventora.local';
const DEV_DEFAULT_DEMO_PASSWORD = 'Demo@Eventora2026';
const DEV_FALLBACK_PASSWORDS = new Set([DEV_DEFAULT_ADMIN_PASSWORD, DEV_DEFAULT_DEMO_PASSWORD]);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface SeedConfig {
  isProduction: boolean;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
  demoName: string;
  demoEmail: string;
  demoPassword: string;
}

export interface SeedResult {
  eventsSeeded: number;
  adminEmail: string;
  demoEmail: string;
}

function assertValidEmail(value: string, label: string): string {
  const normalized = value.trim().toLowerCase();
  if (!normalized || !EMAIL_PATTERN.test(normalized)) {
    throw new Error(`${label} must be a valid email address`);
  }
  return normalized;
}

export function validateStrongPassword(password: string, label: string): void {
  if (DEV_FALLBACK_PASSWORDS.has(password)) {
    throw new Error(`${label} cannot reuse development fallback passwords in production`);
  }
  if (password.length < 12) {
    throw new Error(`${label} must be at least 12 characters long in production`);
  }
  if (
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    throw new Error(
      `${label} must include uppercase, lowercase, numeric, and special characters in production`
    );
  }
}

export function resolveSeedConfig(env: NodeJS.ProcessEnv = process.env): SeedConfig {
  const isProduction = env.NODE_ENV === 'production';
  const adminName = env.SEED_ADMIN_NAME?.trim() || 'Eventora Admin';
  const demoName = env.SEED_DEMO_NAME?.trim() || 'Ananya Rao';

  if (isProduction) {
    const rawAdminEmail = env.SEED_ADMIN_EMAIL?.trim();
    if (!rawAdminEmail) {
      throw new Error('SEED_ADMIN_EMAIL must be explicitly provided in production');
    }
    const adminPassword = env.SEED_ADMIN_PASSWORD;
    if (!adminPassword) {
      throw new Error('SEED_ADMIN_PASSWORD must be explicitly provided in production');
    }
    const demoPassword = env.SEED_DEMO_PASSWORD;
    if (!demoPassword) {
      throw new Error('SEED_DEMO_PASSWORD must be explicitly provided in production');
    }

    const adminEmail = assertValidEmail(rawAdminEmail, 'SEED_ADMIN_EMAIL');
    const demoEmail = assertValidEmail(
      env.SEED_DEMO_EMAIL?.trim() || DEV_DEFAULT_DEMO_EMAIL,
      'SEED_DEMO_EMAIL'
    );

    if (adminEmail === demoEmail) {
      throw new Error('SEED_ADMIN_EMAIL and SEED_DEMO_EMAIL must be distinct email addresses');
    }

    validateStrongPassword(adminPassword, 'SEED_ADMIN_PASSWORD');
    validateStrongPassword(demoPassword, 'SEED_DEMO_PASSWORD');

    return {
      isProduction,
      adminName,
      adminEmail,
      adminPassword,
      demoName,
      demoEmail,
      demoPassword
    };
  }

  const adminEmail = assertValidEmail(
    env.SEED_ADMIN_EMAIL?.trim() || DEV_DEFAULT_ADMIN_EMAIL,
    'SEED_ADMIN_EMAIL'
  );
  const demoEmail = assertValidEmail(
    env.SEED_DEMO_EMAIL?.trim() || DEV_DEFAULT_DEMO_EMAIL,
    'SEED_DEMO_EMAIL'
  );

  if (adminEmail === demoEmail) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_DEMO_EMAIL must be distinct email addresses');
  }

  const adminPassword = env.SEED_ADMIN_PASSWORD || DEV_DEFAULT_ADMIN_PASSWORD;
  const demoPassword = env.SEED_DEMO_PASSWORD || DEV_DEFAULT_DEMO_PASSWORD;

  if (!env.SEED_ADMIN_PASSWORD && env.NODE_ENV !== 'test') {
    console.warn(
      `SEED_ADMIN_PASSWORD not set — using development-only seed password for ${adminEmail}`
    );
  }

  return {
    isProduction,
    adminName,
    adminEmail,
    adminPassword,
    demoName,
    demoEmail,
    demoPassword
  };
}

function daysFromNow(days: number, hour = 19): Date {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(hour - 5, 30, 0, 0);
  return date;
}

function buildEventsData() {
  return [
    {
      eventCode: 'EVT-BLR-MUS-01',
      name: 'Indiranagar Indie & Synthwave Live',
      description:
        'An evening of original indie-electronic bands, modular synths, and rooftop acoustics in the heart of Indiranagar.',
      venue: 'The Courtyard Loft, Indiranagar, Bengaluru',
      category: 'Music',
      dateTime: daysFromNow(4, 19),
      ticketPrice: 899,
      totalSeats: 160,
      seatsAvailable: 64,
      imageUrl: 'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-TEC-02',
      name: 'Bengaluru Systems & AI Craftsmanship Summit',
      description:
        'Full-day practitioner summit on distributed transactions, TypeScript architectures, and responsible AI engineering.',
      venue: 'KTPO Convention Centre, Whitefield, Bengaluru',
      category: 'Technology',
      dateTime: daysFromNow(8, 10),
      ticketPrice: 2499,
      totalSeats: 350,
      seatsAvailable: 142,
      imageUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-COM-03',
      name: 'Late Night Stand-Up Showcase: Koramangala Edition',
      description:
        'Six touring comedians testing fresh 15-minute sets covering tech culture, traffic, and Bengaluru filter coffee.',
      venue: 'Koramangala Comedy Bunker, 5th Block, Bengaluru',
      category: 'Comedy',
      dateTime: daysFromNow(2, 20),
      ticketPrice: 499,
      totalSeats: 90,
      seatsAvailable: 18,
      imageUrl: 'https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-THR-04',
      name: 'Monsoon Letters — Contemporary Kannada & English Play',
      description:
        'An intimate ensemble drama exploring memory, architecture, and resilience set in old Basavanagudi.',
      venue: 'Ranga Shankara Theatre, JP Nagar, Bengaluru',
      category: 'Theatre',
      dateTime: daysFromNow(6, 18),
      ticketPrice: 450,
      totalSeats: 140,
      seatsAvailable: 55,
      imageUrl: 'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-SPT-05',
      name: 'Bengaluru Midnight 10K & Track Invitational',
      description:
        'Floodlit timed 10K community run and 5000m invitational heats with pacers and hydration zones.',
      venue: 'Sree Kanteerava Stadium, Sampangi Rama Nagar, Bengaluru',
      category: 'Sports',
      dateTime: daysFromNow(12, 18),
      ticketPrice: 750,
      totalSeats: 500,
      seatsAvailable: 290,
      imageUrl: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-CNF-06',
      name: 'Founders & Product Builders Networking Mixer',
      description:
        'Curated lightning demos, seed-stage founder roundtables, and open networking over artisanal cold brews.',
      venue: '91springboard, MG Road, Bengaluru',
      category: 'Conferences',
      dateTime: daysFromNow(5, 17),
      ticketPrice: 599,
      totalSeats: 120,
      seatsAvailable: 48,
      imageUrl: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-WRK-07',
      name: 'Cubbon Park Street & Portrait Photography Workshop',
      description:
        'Hands-on morning walk covering natural light framing, prime lens composition, and candid storytelling.',
      venue: 'Cubbon Park Bandstand, Bengaluru',
      category: 'Workshops',
      dateTime: daysFromNow(3, 7),
      ticketPrice: 1199,
      totalSeats: 25,
      seatsAvailable: 9,
      imageUrl: 'https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-WRK-08',
      name: 'Artisan South Indian Culinary & Coffee Brewing Lab',
      description:
        'Interactive tasting and pour-over workshop pairing single-estate Chikmagalur roasts with regional bites.',
      venue: 'Church Street Studio Kitchen, Bengaluru',
      category: 'Workshops',
      dateTime: daysFromNow(9, 11),
      ticketPrice: 1350,
      totalSeats: 36,
      seatsAvailable: 20,
      imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-MUS-09',
      name: 'Classical Fusion Quartet Under the Stars',
      description:
        'Carnatic violin meets acoustic cello and percussion in a serene open-air amphitheatre performance.',
      venue: 'Chowdiah Memorial Hall, Malleswaram, Bengaluru',
      category: 'Music',
      dateTime: daysFromNow(15, 19),
      ticketPrice: 999,
      totalSeats: 220,
      seatsAvailable: 135,
      imageUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-TEC-10',
      name: 'PostgreSQL Performance & Zero-Downtime Migrations Clinic',
      description:
        'Deep-dive technical workshop on indexing, row-level locking, and transactional correctness at scale.',
      venue: 'HSR Layout Tech Hub, Sector 2, Bengaluru',
      category: 'Technology',
      dateTime: daysFromNow(11, 14),
      ticketPrice: 1599,
      totalSeats: 70,
      seatsAvailable: 31,
      imageUrl: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-SPT-11',
      name: 'Corporate 5-a-Side Futsal Championship',
      description:
        'High-tempo floodlit knockout tournament with live refereeing and spectator seating.',
      venue: 'Play Arena, Sarjapur Road, Bengaluru',
      category: 'Sports',
      dateTime: daysFromNow(18, 17),
      ticketPrice: 399,
      totalSeats: 180,
      seatsAvailable: 112,
      imageUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-CNF-12',
      name: 'Design Systems & Product Craft Conference 2026',
      description:
        'Keynotes and critiques from design engineers building accessible, high-contrast web products.',
      venue: 'Sheraton Grand Convention Hall, Rajajinagar, Bengaluru',
      category: 'Conferences',
      dateTime: daysFromNow(22, 9),
      ticketPrice: 2999,
      totalSeats: 280,
      seatsAvailable: 195,
      imageUrl: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-COM-13',
      name: 'Improv & Crowd Work Gala',
      description:
        'Unscripted musical improv and rapid-fire audience games from Bengaluru’s longest-running troupe.',
      venue: 'Jagriti Theatre, Whitefield, Bengaluru',
      category: 'Comedy',
      dateTime: daysFromNow(14, 20),
      ticketPrice: 649,
      totalSeats: 110,
      seatsAvailable: 44,
      imageUrl: 'https://images.unsplash.com/photo-1527224857830-43a7acc85260?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-THR-14',
      name: 'The Glass Clockmaker — Experimental Stage Production',
      description:
        'Minimalist lighting design and live Foley soundscapes bring a gripping sci-fi mystery to life.',
      venue: 'Alliance Francaise Auditorium, Vasanth Nagar, Bengaluru',
      category: 'Theatre',
      dateTime: daysFromNow(20, 19),
      ticketPrice: 550,
      totalSeats: 130,
      seatsAvailable: 77,
      imageUrl: 'https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-SOLDOUT-15',
      name: 'Palace Grounds Sunset Electronic Festival (Sold Out)',
      description:
        'Flagship outdoor music festival featuring three stages and visual projection mapping.',
      venue: 'Palace Grounds, Sadashivanagar, Bengaluru',
      category: 'Music',
      dateTime: daysFromNow(7, 16),
      ticketPrice: 1899,
      totalSeats: 400,
      seatsAvailable: 0,
      imageUrl: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=80'
    },
    {
      eventCode: 'EVT-BLR-PAST-16',
      name: 'Winter Acoustic Sessions (Completed)',
      description:
        'Past intimate acoustic session preserved for past-event and booking history verification.',
      venue: 'Ulsoor Lake Amphitheatre, Bengaluru',
      category: 'Music',
      dateTime: daysFromNow(-4, 18),
      ticketPrice: 599,
      totalSeats: 80,
      seatsAvailable: 12,
      imageUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80'
    }
  ];
}

export async function seedDatabase(
  prismaClient: PrismaClient,
  env: NodeJS.ProcessEnv = process.env
): Promise<SeedResult> {
  const config = resolveSeedConfig(env);
  const eventsData = buildEventsData();

  // Hash passwords outside the database transaction so CPU work never holds DB locks open.
  const [adminHash, demoUserHash] = await Promise.all([
    bcrypt.hash(config.adminPassword, 10),
    bcrypt.hash(config.demoPassword, 10)
  ]);

  const result = await prismaClient.$transaction(async (tx) => {
    const existingAdminCandidate = await tx.user.findUnique({
      where: { email: config.adminEmail }
    });
    if (existingAdminCandidate && existingAdminCandidate.role !== Role.ADMIN) {
      throw new Error(
        `Refusing to promote existing non-admin user (${config.adminEmail}) to ADMIN`
      );
    }

    const admin = existingAdminCandidate
      ? config.isProduction
        ? existingAdminCandidate
        : await tx.user.update({
            where: { id: existingAdminCandidate.id },
            data: { name: config.adminName }
          })
      : await tx.user.create({
          data: {
            name: config.adminName,
            email: config.adminEmail,
            passwordHash: adminHash,
            role: Role.ADMIN
          }
        });

    const existingDemoCandidate = await tx.user.findUnique({
      where: { email: config.demoEmail }
    });
    if (existingDemoCandidate && existingDemoCandidate.role === Role.ADMIN) {
      throw new Error(
        `Refusing to treat existing ADMIN user (${config.demoEmail}) as the demo USER account`
      );
    }

    const demoUser =
      existingDemoCandidate ??
      (await tx.user.create({
        data: {
          name: config.demoName,
          email: config.demoEmail,
          passwordHash: demoUserHash,
          role: Role.USER
        }
      }));

    const seededEvents: Record<string, { id: string; ticketPrice: Prisma.Decimal }> = {};

    for (const evt of eventsData) {
      const eventPayload = {
        name: evt.name,
        description: evt.description,
        venue: evt.venue,
        category: evt.category,
        dateTime: evt.dateTime,
        ticketPrice: new Prisma.Decimal(evt.ticketPrice.toFixed(2)),
        totalSeats: evt.totalSeats,
        seatsAvailable: evt.seatsAvailable,
        imageUrl: evt.imageUrl
      };

      const upserted = await tx.event.upsert({
        where: { eventCode: evt.eventCode },
        // In production, preserve live seat inventory, schedules, prices, and soft-deletes.
        update: config.isProduction ? {} : { ...eventPayload, deletedAt: null },
        create: {
          eventCode: evt.eventCode,
          ...eventPayload
        }
      });
      seededEvents[evt.eventCode] = { id: upserted.id, ticketPrice: upserted.ticketPrice };
    }

    // Create sample bookings for the demo user so My Bookings shows upcoming, past, and cancelled states.
    const upcomingEvt = seededEvents['EVT-BLR-MUS-01'];
    const pastEvt = seededEvents['EVT-BLR-PAST-16'];
    const workshopEvt = seededEvents['EVT-BLR-WRK-07'];

    await tx.booking.upsert({
      where: { bookingReference: 'EVT-DEMO-UP01' },
      update: {},
      create: {
        bookingReference: 'EVT-DEMO-UP01',
        userId: demoUser.id,
        eventId: upcomingEvt.id,
        tickets: 2,
        unitPrice: upcomingEvt.ticketPrice,
        totalPrice: upcomingEvt.ticketPrice.mul(2),
        status: BookingStatus.CONFIRMED
      }
    });

    await tx.booking.upsert({
      where: { bookingReference: 'EVT-DEMO-PA02' },
      update: {},
      create: {
        bookingReference: 'EVT-DEMO-PA02',
        userId: demoUser.id,
        eventId: pastEvt.id,
        tickets: 1,
        unitPrice: pastEvt.ticketPrice,
        totalPrice: pastEvt.ticketPrice,
        status: BookingStatus.CONFIRMED
      }
    });

    await tx.booking.upsert({
      where: { bookingReference: 'EVT-DEMO-CN03' },
      update: {},
      create: {
        bookingReference: 'EVT-DEMO-CN03',
        userId: demoUser.id,
        eventId: workshopEvt.id,
        tickets: 1,
        unitPrice: workshopEvt.ticketPrice,
        totalPrice: workshopEvt.ticketPrice,
        status: BookingStatus.CANCELLED,
        cancelledAt: new Date()
      }
    });

    return {
      eventsSeeded: eventsData.length,
      adminEmail: admin.email,
      demoEmail: demoUser.email
    };
  }, {
    maxWait: 15000,
    timeout: 60000
  });

  if (env.NODE_ENV !== 'test') {
    console.info(
      `Seeded ${result.eventsSeeded} events, admin (${result.adminEmail}), and demo user (${result.demoEmail}).`
    );
  }

  return result;
}

if (!process.env.VITEST && require.main === module) {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
  const prisma = new PrismaClient();
  seedDatabase(prisma, process.env)
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
