export type Role = 'USER' | 'ADMIN';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export const EVENT_CATEGORIES = [
  'Music',
  'Technology',
  'Sports',
  'Theatre',
  'Comedy',
  'Workshops',
  'Conferences'
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface AuthResponse {
  user: UserDto;
  token: string;
}

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number | string;
  totalSeats: number;
  seatsAvailable: number;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SearchEventsParams {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
  sortBy?: 'dateTime' | 'ticketPrice' | 'name';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface SearchEventsResponse {
  events: EventDto[];
  pagination: PaginationMeta;
}

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  imageUrl: string | null;
  isDeleted: boolean;
}

export interface BookingDto {
  id: string;
  bookingReference: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number | string;
  totalPrice: number | string;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: BookingEventSummary;
}

export interface AdminAnalyticsDto {
  totalEvents: number;
  upcomingEvents: number;
  confirmedBookings: number;
  ticketsBooked: number;
  totalAvailableSeats: number;
  bookingValue: number | string;
  popularEvents: {
    eventId: string;
    name: string;
    category: string;
    ticketsBooked: number;
    bookingValue: number | string;
    bookingsCount: number;
  }[];
  categoryDistribution: {
    category: string;
    count: number;
  }[];
}

export interface ApiErrorDetail {
  path?: string;
  message: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}
