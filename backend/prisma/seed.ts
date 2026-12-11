import path from 'node:path';
import { BookingStatus, Prisma, PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const prisma = new PrismaClient();

function daysFromNow(days: number, hour = 19): Date {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(hour - 5, 30, 0, 0);
  return date;
}

async function main() {
  if (process.env.NODE_ENV === 'production' && !process.env.SEED_ADMIN_PASSWORD) {
    throw new Error('SEED_ADMIN_PASSWORD must be explicitly provided in production');
  }

  const adminName = process.env.SEED_ADMIN_NAME || 'Eventora Admin';
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@eventora.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@Eventora2026';

  if (!process.env.SEED_ADMIN_PASSWORD) {
    console.warn(
      'SEED_ADMIN_PASSWORD not set in .env — using development-only seed password for admin@eventora.local'
    );
  }

  const adminHash = await bcrypt.hash(adminPassword, 10);
  const demoUserHash = await bcrypt.hash('Demo@Eventora2026', 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: adminName, role: Role.ADMIN },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash: adminHash,
      role: Role.ADMIN
    }
  });

  const demoUser = await prisma.user.upsert({
    where: { email: 'ananya@eventora.local' },
    update: {},
    create: {
      name: 'Ananya Rao',
      email: 'ananya@eventora.local',
      passwordHash: demoUserHash,
      role: Role.USER
    }
  });

  const eventsData = [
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

  const seededEvents: Record<string, { id: string; ticketPrice: Prisma.Decimal }> = {};

  for (const evt of eventsData) {
    const upserted = await prisma.event.upsert({
      where: { eventCode: evt.eventCode },
      update: {
        name: evt.name,
        description: evt.description,
        venue: evt.venue,
        category: evt.category,
        dateTime: evt.dateTime,
        ticketPrice: new Prisma.Decimal(evt.ticketPrice.toFixed(2)),
        totalSeats: evt.totalSeats,
        seatsAvailable: evt.seatsAvailable,
        imageUrl: evt.imageUrl,
        deletedAt: null
      },
      create: {
        eventCode: evt.eventCode,
        name: evt.name,
        description: evt.description,
        venue: evt.venue,
        category: evt.category,
        dateTime: evt.dateTime,
        ticketPrice: new Prisma.Decimal(evt.ticketPrice.toFixed(2)),
        totalSeats: evt.totalSeats,
        seatsAvailable: evt.seatsAvailable,
        imageUrl: evt.imageUrl
      }
    });
    seededEvents[evt.eventCode] = { id: upserted.id, ticketPrice: upserted.ticketPrice };
  }

  // Create sample bookings for the demo user so My Bookings shows upcoming, past, and cancelled states.
  const upcomingEvt = seededEvents['EVT-BLR-MUS-01'];
  const pastEvt = seededEvents['EVT-BLR-PAST-16'];
  const workshopEvt = seededEvents['EVT-BLR-WRK-07'];

  await prisma.booking.upsert({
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

  await prisma.booking.upsert({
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

  await prisma.booking.upsert({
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

  console.info(
    `Seeded ${eventsData.length} events, admin (${admin.email}), and demo user (${demoUser.email}).`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
