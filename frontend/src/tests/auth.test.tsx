import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { AdminRoute, ProtectedRoute } from '../features/auth/RouteGuards';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ApiClientError } from '../services/apiClient';
import { authApi } from '../services/authApi';

function renderWithProviders(initialPath: string, element: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialPath]}>{element}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('Authentication UI & Route Guards', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('validates login form inputs and shows backend error on invalid credentials', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockRejectedValueOnce(
      new ApiClientError('Invalid email or password', 401, 'INVALID_CREDENTIALS')
    );

    renderWithProviders(
      '/login',
      <Routes>
        <Route path="/login" element={<LoginPage />} />
      </Routes>
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'ananya@eventora.local');
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('logs in successfully and navigates to home', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockResolvedValueOnce({
      token: 'jwt-token-123',
      user: {
        id: 'u1',
        name: 'Ananya Rao',
        email: 'ananya@eventora.local',
        role: 'USER',
        createdAt: new Date().toISOString()
      }
    });

    renderWithProviders(
      '/login',
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<div>Discover Home</div>} />
      </Routes>
    );

    await user.type(screen.getByLabelText(/email address/i), 'ananya@eventora.local');
    await user.type(screen.getByLabelText(/^password$/i), 'Demo@Eventora2026');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Discover Home')).toBeInTheDocument();
  });

  it('validates password confirmation mismatch on registration', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      '/register',
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
      </Routes>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Karan Verma');
    await user.type(screen.getByLabelText(/email address/i), 'karan@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/^confirm password$/i), 'Mismatch123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated users from ProtectedRoute and blocks USER from AdminRoute', async () => {
    renderWithProviders(
      '/bookings',
      <Routes>
        <Route path="/login" element={<div>Login Screen</div>} />
        <Route
          path="/bookings"
          element={
            <ProtectedRoute>
              <div>Private Bookings</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    );

    expect(await screen.findByText('Login Screen')).toBeInTheDocument();

    localStorage.setItem('eventora_auth_token', 'user-jwt');
    vi.spyOn(authApi, 'me').mockResolvedValueOnce({
      user: {
        id: 'u1',
        name: 'Regular User',
        email: 'user@example.com',
        role: 'USER',
        createdAt: new Date().toISOString()
      }
    });

    renderWithProviders(
      '/admin',
      <Routes>
        <Route path="/" element={<div>Home Fallback</div>} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <div>Secret Admin Panel</div>
            </AdminRoute>
          }
        />
      </Routes>
    );

    await waitFor(() => {
      expect(screen.queryByText('Secret Admin Panel')).not.toBeInTheDocument();
    });
  });
});
