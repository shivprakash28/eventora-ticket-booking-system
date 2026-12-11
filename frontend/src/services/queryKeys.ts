import { SearchEventsParams } from '../types/api';

export const queryKeys = {
  events: {
    all: ['events'] as const,
    upcoming: () => ['events', 'upcoming'] as const,
    search: (params: SearchEventsParams) => ['events', 'search', params] as const,
    detail: (id: string) => ['events', 'detail', id] as const
  },
  bookings: {
    me: () => ['bookings', 'me'] as const
  },
  admin: {
    events: () => ['admin', 'events'] as const,
    analytics: () => ['admin', 'analytics'] as const
  }
};
