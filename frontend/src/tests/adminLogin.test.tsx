import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { AdminRoute } from '../features/auth/RouteGuards';
import { AdminLoginPage } from '../pages/AdminLoginPage';
import { LoginPage } from '../pages/LoginPage';
import { ApiClientError } from '../services/apiClient';
import { authApi } from '../services/authApi';

function renderAuthFlow(initialPath: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialPath]}>
            <Routes>
              <Route path="/" element={<div>Public Discovery Home</div>} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <div>Admin Overview Console</div>
                  </AdminRoute>
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('Admin Login Flow & Authorization', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('navigates from User Login to Admin Login and back to User Login', async () => {
    const user = userEvent.setup();
    renderAuthFlow('/login');

    expect(screen.getByText(/for authorized administrators only\./i)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /admin login/i }));

    expect(await screen.findByRole('heading', { name: /admin login/i })).toBeInTheDocument();
    expect(
      screen.getByText(/sign in to manage events and monitor bookings/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /back to user login/i }));
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });

  it('authenticates an ADMIN account and navigates to /admin', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockResolvedValueOnce({
      token: 'admin-jwt-token',
      user: {
        id: 'adm-1',
        name: 'Eventora Admin',
        email: 'admin@eventora.local',
        role: 'ADMIN',
        createdAt: new Date().toISOString()
      }
    });

    renderAuthFlow('/admin/login');

    await user.type(screen.getByLabelText(/email address/i), 'admin@eventora.local');
    await user.type(screen.getByLabelText(/^password$/i), 'AdminPass123!');
    await user.click(screen.getByRole('button', { name: /sign in as admin/i }));

    expect(await screen.findByText('Admin Overview Console')).toBeInTheDocument();
    expect(localStorage.getItem('eventora_auth_token')).toBe('admin-jwt-token');
  });

  it('displays clear error on invalid admin credentials', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockRejectedValueOnce(
      new ApiClientError('Invalid email or password', 401, 'INVALID_CREDENTIALS')
    );

    renderAuthFlow('/admin/login');

    await user.type(screen.getByLabelText(/email address/i), 'admin@eventora.local');
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPassword');
    await user.click(screen.getByRole('button', { name: /sign in as admin/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('rejects a normal USER account attempting Admin Login and clears session token', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockResolvedValueOnce({
      token: 'user-jwt-token',
      user: {
        id: 'u-1',
        name: 'Normal User',
        email: 'user@eventora.local',
        role: 'USER',
        createdAt: new Date().toISOString()
      }
    });

    renderAuthFlow('/admin/login');

    await user.type(screen.getByLabelText(/email address/i), 'user@eventora.local');
    await user.type(screen.getByLabelText(/^password$/i), 'UserPass123!');
    await user.click(screen.getByRole('button', { name: /sign in as admin/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/administrator privileges/i);
    await waitFor(() => {
      expect(localStorage.getItem('eventora_auth_token')).toBeNull();
    });
    expect(screen.queryByText('Admin Overview Console')).not.toBeInTheDocument();
  });
});
