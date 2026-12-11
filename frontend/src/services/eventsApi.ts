import { EventDto, SearchEventsParams, SearchEventsResponse } from '../types/api';
import { apiRequest } from './apiClient';

export interface EventMutationPayload {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  imageUrl?: string | null;
}

function buildSearchQueryString(params: SearchEventsParams): string {
  const sp = new URLSearchParams();
  if (params.name) sp.set('name', params.name);
  if (params.venue) sp.set('venue', params.venue);
  if (params.category) sp.set('category', params.category);
  if (params.startDate) sp.set('startDate', params.startDate);
  if (params.endDate) sp.set('endDate', params.endDate);
  if (params.minPrice !== undefined) sp.set('minPrice', String(params.minPrice));
  if (params.maxPrice !== undefined) sp.set('maxPrice', String(params.maxPrice));
  if (params.includePast) sp.set('includePast', 'true');
  if (params.sortBy) sp.set('sortBy', params.sortBy);
  if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const eventsApi = {
  listUpcoming(): Promise<{ events: EventDto[] }> {
    return apiRequest<{ events: EventDto[] }>('/events');
  },

  search(params: SearchEventsParams, signal?: AbortSignal): Promise<SearchEventsResponse> {
    return apiRequest<SearchEventsResponse>(`/events/search${buildSearchQueryString(params)}`, {
      signal
    });
  },

  getById(id: string): Promise<{ event: EventDto }> {
    return apiRequest<{ event: EventDto }>(`/events/${id}`);
  },

  create(payload: EventMutationPayload): Promise<{ event: EventDto }> {
    return apiRequest<{ event: EventDto }>('/events', {
      method: 'POST',
      body: payload
    });
  },

  update(id: string, payload: Partial<EventMutationPayload>): Promise<{ event: EventDto }> {
    return apiRequest<{ event: EventDto }>(`/events/${id}`, {
      method: 'PUT',
      body: payload
    });
  },

  remove(id: string): Promise<{ message: string; id: string }> {
    return apiRequest<{ message: string; id: string }>(`/events/${id}`, {
      method: 'DELETE'
    });
  },

  addSeats(id: string, seats: number): Promise<{ event: EventDto }> {
    return apiRequest<{ event: EventDto }>(`/events/${id}/add-seats`, {
      method: 'POST',
      body: { seats }
    });
  }
};
