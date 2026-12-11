import { AuthResponse, UserDto } from '../types/api';
import { apiRequest } from './apiClient';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export const authApi = {
  register(payload: RegisterPayload): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      skipUnauthorizedCallback: true
    });
  },

  login(payload: LoginPayload): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      skipUnauthorizedCallback: true
    });
  },

  me(): Promise<{ user: UserDto }> {
    return apiRequest<{ user: UserDto }>('/auth/me', {
      method: 'GET',
      skipUnauthorizedCallback: true
    });
  }
};
