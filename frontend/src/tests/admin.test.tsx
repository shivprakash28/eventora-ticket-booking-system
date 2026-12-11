import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { AdminEventFormPage } from '../pages/admin/AdminEventFormPage';
import { AdminEventsPage } from '../pages/admin/AdminEventsPage';
import { AdminOverviewPage } from '../pages/admin/AdminOverviewPage';
import { adminApi } from '../services/adminApi';
import { ApiClientError } from '../services/apiClient';
import { authApi } from '../services/authApi';
import { eventsApi } from '../services/eventsApi';
import { EventDto } from '../types/api';

const futureIso = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const adminEvents: EventDto[] = [
  {
    id: 'evt-adm-1',
    eventCode: 'EVT-ADM-01',
    name: 'Craftsmanship Tech Summit',
    description: 'Engineering conference',
    venue: 'Whitefield KTPO',
    category: 'Technology',
    dateTime: futureIso(8),
    ticketPrice: 1500,
    totalSeats: 100,
    seatsAvailable: 40,
    imageUrl: null,
    createdAt: futureIso(-5),
    updatedAt: futureIso(-1)
  }
];

function renderAdminRoute(initialPath: string, routes: React.ReactNode) {
  localStorage.setItem('eventora_auth_token', 'admin-jwt');
  vi.spyOn(authApi, 'me').mockResolvedValue({
    user: {
      id: 'adm-1',
      name: 'Eventora Admin',
      email: 'admin@eventora.local',
      role: 'ADMIN',
      createdAt: futureIso(-10)
    }
  });

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialPath]}>{routes}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('Admin Dashboard UI', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders real database analytics on AdminOverviewPage', async () => {
    vi.spyOn(adminApi, 'getAnalytics').mockResolvedValue({
      analytics: {
        totalEvents: 16,
        upcomingEvents: 15,
        confirmedBookings: 4,
        ticketsBooked: 9,
        totalAvailableSeats: 1200,
        bookingValue: 9450,
        popularEvents: [
          {
            eventId: 'evt-adm-1',
            name: 'Craftsmanship Tech Summit',
            category: 'Technology',
            ticketsBooked: 6,
            bookingValue: 9000,
            bookingsCount: 2
          }
        ],
        categoryDistribution: [{ category: 'Technology', count: 3 }]
      }
    });

    renderAdminRoute(
      '/admin',
      <Routes>
        <Route path="/admin" element={<AdminOverviewPage />} />
      </Routes>
    );

    expect(await screen.findByText('Total Booking Value')).toBeInTheDocument();
    expect(screen.getByText(/9,450/)).toBeInTheDocument();
    expect(screen.getByText('Craftsmanship Tech Summit')).toBeInTheDocument();
  });

  it('previews resulting capacity and adds seats via AddSeatsModal, and surfaces delete policy error', async () => {
    const user = userEvent.setup();
    vi.spyOn(adminApi, 'listAllEvents').mockResolvedValue({ events: adminEvents });
    const addSeatsSpy = vi.spyOn(eventsApi, 'addSeats').mockResolvedValueOnce({
      event: { ...adminEvents[0], totalSeats: 125, seatsAvailable: 65 }
    });
    vi.spyOn(eventsApi, 'remove').mockRejectedValueOnce(
      new ApiClientError(
        'Cannot delete an upcoming event with active confirmed bookings. Ticket holders must cancel first.',
        409,
        'EVENT_HAS_ACTIVE_BOOKINGS'
      )
    );

    renderAdminRoute(
      '/admin/events',
      <Routes>
        <Route path="/admin/events" element={<AdminEventsPage />} />
      </Routes>
    );

    expect(await screen.findAllByText('EVT-ADM-01')).not.toHaveLength(0);

    // Add seats interaction
    await user.click(screen.getAllByRole('button', { name: /add seats/i })[0]);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    const seatsInput = screen.getByLabelText(/additional seats/i);
    expect(screen.getByText('125')).toBeInTheDocument();
    fireEvent.change(seatsInput, { target: { value: '50' } });
    expect(screen.getByText('150')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm add seats/i }));
    await waitFor(() => {
      expect(addSeatsSpy).toHaveBeenCalledWith('evt-adm-1', 50);
    });

    // Delete event interaction with active-booking protection error
    await user.click(screen.getAllByRole('button', { name: /delete/i })[0]);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /active confirmed bookings/i
    );
  });

  it('validates required event fields in AdminEventFormPage', async () => {
    const user = userEvent.setup();
    renderAdminRoute(
      '/admin/events/new',
      <Routes>
        <Route path="/admin/events/new" element={<AdminEventFormPage />} />
      </Routes>
    );

    await user.click(await screen.findByRole('button', { name: /create event/i }));
    expect(await screen.findByText(/event code must be at least 2/i)).toBeInTheDocument();
  });
});
