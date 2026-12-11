import crypto from 'node:crypto';
import { Booking, BookingStatus, Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../errors/AppError';
import { multiplyMoney, toMoneyDecimal } from '../utils/money';

export type BookingWithEvent = Booking & { event: Event };

function generateBookingReference(): string {
  return `EVT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export const bookingRepository = {
  async insertBookingRecord(
    tx: Prisma.TransactionClient,
    data: {
      bookingReference: string;
      userId: string;
      eventId: string;
      tickets: number;
      unitPrice: Prisma.Decimal;
      totalPrice: Prisma.Decimal;
    }
  ): Promise<BookingWithEvent> {
    return tx.booking.create({
      data: {
        bookingReference: data.bookingReference,
        userId: data.userId,
        eventId: data.eventId,
        tickets: data.tickets,
        unitPrice: data.unitPrice,
        totalPrice: data.totalPrice,
        status: BookingStatus.CONFIRMED
      },
      include: { event: true }
    });
  },

  async restoreSeatsOnCancel(
    tx: Prisma.TransactionClient,
    eventId: string,
    tickets: number
  ): Promise<void> {
    await tx.$executeRaw`
      UPDATE "Event"
      SET "seatsAvailable" = "seatsAvailable" + ${tickets},
          "updatedAt" = NOW()
      WHERE "id" = ${eventId}::uuid
    `;
  },

  async bookTicketsTransaction(
    userId: string,
    eventId: string,
    tickets: number
  ): Promise<BookingWithEvent> {
    return prisma.$transaction(async (tx) => {
      const lockedEvents = await tx.$queryRaw<Event[]>`
        SELECT * FROM "Event"
        WHERE "id" = ${eventId}::uuid
        FOR UPDATE
      `;
      const existingEvent = lockedEvents[0];

      if (!existingEvent || existingEvent.deletedAt !== null) {
        throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
      }

      if (new Date(existingEvent.dateTime) <= new Date()) {
        throw new AppError(
          'Cannot book tickets for an event that has already started or passed',
          400,
          'EVENT_ALREADY_STARTED'
        );
      }

      const updatedEvents = await tx.$queryRaw<Event[]>`
        UPDATE "Event"
        SET "seatsAvailable" = "seatsAvailable" - ${tickets},
            "updatedAt" = NOW()
        WHERE "id" = ${eventId}::uuid
          AND "deletedAt" IS NULL
          AND "dateTime" > NOW()
          AND "seatsAvailable" >= ${tickets}
        RETURNING *
      `;

      const updatedEvent = updatedEvents[0];
      if (!updatedEvent) {
        if (existingEvent.seatsAvailable === 0) {
          throw new AppError('This event is sold out', 409, 'SOLD_OUT');
        }
        throw new AppError(
          `Only ${existingEvent.seatsAvailable} seat(s) available`,
          409,
          'INSUFFICIENT_SEATS'
        );
      }

      const unitPrice = toMoneyDecimal(updatedEvent.ticketPrice);
      const totalPrice = multiplyMoney(unitPrice, tickets);

      return bookingRepository.insertBookingRecord(tx, {
        bookingReference: generateBookingReference(),
        userId,
        eventId,
        tickets,
        unitPrice,
        totalPrice
      });
    });
  },

  async findByUserId(userId: string): Promise<BookingWithEvent[]> {
    return prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: [{ bookedAt: 'desc' }, { id: 'asc' }]
    });
  },

  async cancelBookingTransaction(
    userId: string,
    bookingId: string
  ): Promise<BookingWithEvent> {
    return prisma.$transaction(async (tx) => {
      // Read booking eventId without locking first, then lock Event -> Booking
      // in canonical order to match booking/deletion transactions and prevent deadlocks.
      const bookingMeta = await tx.booking.findUnique({
        where: { id: bookingId },
        select: { id: true, eventId: true }
      });

      if (!bookingMeta) {
        throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
      }

      const lockedEvents = await tx.$queryRaw<Event[]>`
        SELECT * FROM "Event"
        WHERE "id" = ${bookingMeta.eventId}::uuid
        FOR UPDATE
      `;
      const event = lockedEvents[0];
      if (!event) {
        throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
      }

      const lockedBookings = await tx.$queryRaw<Booking[]>`
        SELECT * FROM "Booking"
        WHERE "id" = ${bookingId}::uuid
        FOR UPDATE
      `;
      const booking = lockedBookings[0];
      if (!booking) {
        throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
      }

      if (booking.userId !== userId) {
        throw new AppError(
          'Only the booking owner can cancel this booking',
          403,
          'FORBIDDEN'
        );
      }

      if (new Date(event.dateTime) <= new Date()) {
        throw new AppError(
          'Cannot cancel a booking after the event has started',
          400,
          'EVENT_ALREADY_STARTED'
        );
      }

      const cancelledRows = await tx.$queryRaw<Booking[]>`
        UPDATE "Booking"
        SET "status" = 'CANCELLED',
            "cancelledAt" = NOW()
        WHERE "id" = ${bookingId}::uuid
          AND "userId" = ${userId}::uuid
          AND "status" = 'CONFIRMED'
        RETURNING *
      `;

      if (cancelledRows.length === 0) {
        throw new AppError('Booking has already been cancelled', 409, 'BOOKING_ALREADY_CANCELLED');
      }

      await bookingRepository.restoreSeatsOnCancel(tx, booking.eventId, booking.tickets);

      const updatedBooking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true }
      });

      return updatedBooking!;
    });
  }
};
