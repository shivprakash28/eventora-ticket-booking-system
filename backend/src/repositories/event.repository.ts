import { Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../errors/AppError';
import { toMoneyDecimal } from '../utils/money';
import {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput
} from '../validators/event.validator';

export interface EventSearchResult {
  events: Event[];
  total: number;
}

export const eventRepository = {
  async findUpcomingActive(now: Date): Promise<Event[]> {
    return prisma.event.findMany({
      where: {
        deletedAt: null,
        dateTime: { gt: now }
      },
      orderBy: [{ dateTime: 'asc' }, { id: 'asc' }]
    });
  },

  async findActiveById(id: string): Promise<Event | null> {
    return prisma.event.findFirst({
      where: {
        id,
        deletedAt: null
      }
    });
  },

  async findByEventCode(eventCode: string): Promise<Event | null> {
    return prisma.event.findUnique({
      where: { eventCode }
    });
  },

  async searchActive(query: SearchEventsQuery, now: Date): Promise<EventSearchResult> {
    const where: Prisma.EventWhereInput = {
      deletedAt: null
    };

    if (query.includePast !== 'true') {
      where.dateTime = { gt: now };
    }

    if (query.name) {
      where.name = { contains: query.name, mode: 'insensitive' };
    }

    if (query.venue) {
      where.venue = { contains: query.venue, mode: 'insensitive' };
    }

    if (query.category) {
      where.category = { equals: query.category, mode: 'insensitive' };
    }

    if (query.startDate || query.endDate) {
      const existingDateFilter =
        (where.dateTime as Prisma.DateTimeFilter<'Event'> | undefined) ?? {};
      where.dateTime = {
        ...existingDateFilter,
        ...(query.startDate ? { gte: query.startDate } : {}),
        ...(query.endDate ? { lte: query.endDate } : {})
      };
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.ticketPrice = {
        ...(query.minPrice !== undefined ? { gte: toMoneyDecimal(query.minPrice) } : {}),
        ...(query.maxPrice !== undefined ? { lte: toMoneyDecimal(query.maxPrice) } : {})
      };
    }

    const orderBy: Prisma.EventOrderByWithRelationInput[] = [
      { [query.sortBy]: query.sortOrder },
      { id: 'asc' }
    ];

    const skip = (query.page - 1) * query.limit;

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        orderBy,
        skip,
        take: query.limit
      }),
      prisma.event.count({ where })
    ]);

    return { events, total };
  },

  async createEvent(data: CreateEventInput): Promise<Event> {
    return prisma.event.create({
      data: {
        eventCode: data.eventCode,
        name: data.name,
        description: data.description ?? '',
        venue: data.venue,
        category: data.category,
        dateTime: data.dateTime,
        ticketPrice: toMoneyDecimal(data.ticketPrice),
        totalSeats: data.totalSeats,
        seatsAvailable: data.totalSeats,
        imageUrl: data.imageUrl ?? null
      }
    });
  },

  async updateEvent(id: string, data: UpdateEventInput): Promise<Event> {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Event[]>`
        SELECT * FROM "Event"
        WHERE "id" = ${id}::uuid AND "deletedAt" IS NULL
        FOR UPDATE
      `;
      const existing = rows[0];
      if (!existing) {
        throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
      }

      if (data.eventCode && data.eventCode !== existing.eventCode) {
        const duplicate = await tx.event.findUnique({
          where: { eventCode: data.eventCode }
        });
        if (duplicate) {
          throw new AppError(
            `An event with code "${data.eventCode}" already exists`,
            409,
            'EVENT_CODE_ALREADY_EXISTS'
          );
        }
      }

      let nextSeatsAvailable = existing.seatsAvailable;
      if (data.totalSeats !== undefined) {
        const bookedSeats = existing.totalSeats - existing.seatsAvailable;
        if (data.totalSeats < bookedSeats) {
          throw new AppError(
            `Total seats cannot be less than already booked seats (${bookedSeats})`,
            409,
            'INVALID_CAPACITY'
          );
        }
        nextSeatsAvailable = data.totalSeats - bookedSeats;
      }

      return tx.event.update({
        where: { id },
        data: {
          ...(data.eventCode !== undefined ? { eventCode: data.eventCode } : {}),
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.venue !== undefined ? { venue: data.venue } : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(data.dateTime !== undefined ? { dateTime: data.dateTime } : {}),
          ...(data.ticketPrice !== undefined
            ? { ticketPrice: toMoneyDecimal(data.ticketPrice) }
            : {}),
          ...(data.totalSeats !== undefined
            ? { totalSeats: data.totalSeats, seatsAvailable: nextSeatsAvailable }
            : {}),
          ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl } : {})
        }
      });
    });
  },

  async softDeleteEvent(id: string): Promise<Event | null> {
    return prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Event[]>`
        SELECT * FROM "Event"
        WHERE "id" = ${id}::uuid AND "deletedAt" IS NULL
        FOR UPDATE
      `;
      const existing = locked[0];
      if (!existing) {
        return null;
      }

      // Cancel any remaining CONFIRMED bookings atomically so no confirmed booking
      // points to a deleted event while preserving full booking history.
      const cancelledRows = await tx.$queryRaw<{ tickets: number }[]>`
        UPDATE "Booking"
        SET "status" = 'CANCELLED',
            "cancelledAt" = NOW()
        WHERE "eventId" = ${id}::uuid
          AND "status" = 'CONFIRMED'
        RETURNING "tickets"
      `;

      const ticketsToRestore = cancelledRows.reduce((sum, row) => sum + row.tickets, 0);

      return tx.event.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          ...(ticketsToRestore > 0
            ? { seatsAvailable: { increment: ticketsToRestore } }
            : {})
        }
      });
    });
  },

  async addSeatsAtomically(id: string, seats: number): Promise<Event | null> {
    const updatedRows = await prisma.$queryRaw<Event[]>`
      UPDATE "Event"
      SET "totalSeats" = "totalSeats" + ${seats},
          "seatsAvailable" = "seatsAvailable" + ${seats},
          "updatedAt" = NOW()
      WHERE "id" = ${id}::uuid
        AND "deletedAt" IS NULL
      RETURNING *
    `;
    return updatedRows[0] ?? null;
  }
};
