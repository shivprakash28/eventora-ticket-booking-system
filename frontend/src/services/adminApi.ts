import { AdminAnalyticsDto, EventDto } from '../types/api';
import { apiRequest } from './apiClient';

export const adminApi = {
  listAllEvents(): Promise<{ events: EventDto[] }> {
    return apiRequest<{ events: EventDto[] }>('/admin/events');
  },

  getAnalytics(): Promise<{ analytics: AdminAnalyticsDto }> {
    return apiRequest<{ analytics: AdminAnalyticsDto }>('/admin/analytics');
  }
};
