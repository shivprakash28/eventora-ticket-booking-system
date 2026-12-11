import { Event, Prisma } from '@prisma/client';
import { AppError } from '../errors/AppError';
import { eventRepository } from '../repositories/event.repository';
import {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput
} from '../validators/event.validator';

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  seatsAvailable: number;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toEventDto(event: Event): EventDto {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: Number(new Prisma.Decimal(event.ticketPrice).toFixed(2)),
    totalSeats: event.totalSeats,
    seatsAvailable: event.seatsAvailable,
    imageUrl: event.imageUrl,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt
  };
}

export const eventService = {
  async listUpcomingEvents(): Promise<EventDto[]> {
    const events = await eventRepository.findUpcomingActive(new Date());
    return events.map(toEventDto);
  },

  async getEventById(id: string): Promise<EventDto> {
    const event = await eventRepository.findActiveById(id);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    return toEventDto(event);
  },

  async searchEvents(query: SearchEventsQuery) {
    const { events, total } = await eventRepository.searchActive(query, new Date());
    const totalPages = Math.max(1, Math.ceil(total / query.limit));
    return {
      events: events.map(toEventDto),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages
      }
    };
  },

  async createEvent(input: CreateEventInput): Promise<EventDto> {
    const existing = await eventRepository.findByEventCode(input.eventCode);
    if (existing) {
      throw new AppError(
        `An event with code "${input.eventCode}" already exists`,
        409,
        'EVENT_CODE_ALREADY_EXISTS'
      );
    }

    try {
      const event = await eventRepository.createEvent(input);
      return toEventDto(event);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new AppError(
          `An event with code "${input.eventCode}" already exists`,
          409,
          'EVENT_CODE_ALREADY_EXISTS'
        );
      }
      throw err;
    }
  },

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
    try {
      const event = await eventRepository.updateEvent(id, input);
      return toEventDto(event);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new AppError(
          `An event with code "${input.eventCode}" already exists`,
          409,
          'EVENT_CODE_ALREADY_EXISTS'
        );
      }
      throw err;
    }
  },

  async deleteEvent(id: string): Promise<{ message: string; id: string }> {
    const deleted = await eventRepository.softDeleteEvent(id);
    if (!deleted) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    return { message: 'Event deleted successfully', id: deleted.id };
  },

  async addSeats(id: string, seats: number): Promise<EventDto> {
    const updated = await eventRepository.addSeatsAtomically(id, seats);
    if (!updated) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    return toEventDto(updated);
  }
};
