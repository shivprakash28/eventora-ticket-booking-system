import { BookingStatus } from '@prisma/client';
import { BookingWithEvent, bookingRepository } from '../repositories/booking.repository';
import { toMoneyNumber } from '../utils/money';

export interface BookingDto {
  id: string;
  bookingReference: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: Date;
    imageUrl: string | null;
    isDeleted: boolean;
  };
}

export function toBookingDto(booking: BookingWithEvent): BookingDto {
  return {
    id: booking.id,
    bookingReference: booking.bookingReference,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    unitPrice: toMoneyNumber(booking.unitPrice),
    totalPrice: toMoneyNumber(booking.totalPrice),
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
    event: {
      id: booking.event.id,
      eventCode: booking.event.eventCode,
      name: booking.event.name,
      venue: booking.event.venue,
      category: booking.event.category,
      dateTime: booking.event.dateTime,
      imageUrl: booking.event.imageUrl,
      isDeleted: booking.event.deletedAt !== null
    }
  };
}

export const bookingService = {
  async bookTickets(userId: string, eventId: string, tickets: number): Promise<BookingDto> {
    const booking = await bookingRepository.bookTicketsTransaction(userId, eventId, tickets);
    return toBookingDto(booking);
  },

  async listUserBookings(userId: string): Promise<BookingDto[]> {
    const bookings = await bookingRepository.findByUserId(userId);
    return bookings.map(toBookingDto);
  },

  async cancelBooking(userId: string, bookingId: string): Promise<BookingDto> {
    const booking = await bookingRepository.cancelBookingTransaction(userId, bookingId);
    return toBookingDto(booking);
  }
};
