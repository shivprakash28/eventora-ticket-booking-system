import { BookingDto } from '../types/api';
import { apiRequest } from './apiClient';

export const bookingsApi = {
  bookTickets(eventId: string, tickets: number): Promise<{ booking: BookingDto }> {
    return apiRequest<{ booking: BookingDto }>(`/events/${eventId}/book`, {
      method: 'POST',
      body: { tickets }
    });
  },

  getMyBookings(): Promise<{ bookings: BookingDto[] }> {
    return apiRequest<{ bookings: BookingDto[] }>('/bookings/me');
  },

  cancelBooking(bookingId: string): Promise<{ booking: BookingDto }> {
    return apiRequest<{ booking: BookingDto }>(`/bookings/${bookingId}/cancel`, {
      method: 'POST'
    });
  }
};
