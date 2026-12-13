import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { EventDetailsPage } from '../pages/EventDetailsPage';
import { HomePage } from '../pages/HomePage';
import { MyBookingsPage } from '../pages/MyBookingsPage';
import { ApiClientError } from '../services/apiClient';
import { authApi } from '../services/authApi';
import { bookingsApi } from '../services/bookingsApi';
import { eventsApi } from '../services/eventsApi';
import { BookingDto, EventDto } from '../types/api';

const futureIso = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const pastIso = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

const sampleEvents: EventDto[] = [
  {
    id: 'evt-1',
    eventCode: 'EVT-MUS-1',
    name: 'Indiranagar Indie Live',
    description: 'Rooftop indie showcase.',
    venue: 'Indiranagar Loft, Bengaluru',
    category: 'Music',
    dateTime: futureIso(5),
    ticketPrice: 750,
    totalSeats: 100,
    seatsAvailable: 4,
    imageUrl: null,
    createdAt: pastIso(10),
    updatedAt: pastIso(1)
  },
  {
    id: 'evt-2',
    eventCode: 'EVT-SOLD-2',
    name: 'Sold Out Tech Summit',
    description: 'Packed conference.',
    venue: 'Whitefield KTPO, Bengaluru',
    category: 'Technology',
    dateTime: futureIso(10),
    ticketPrice: 1500,
    totalSeats: 200,
    seatsAvailable: 0,
    imageUrl: null,
    createdAt: pastIso(10),
    updatedAt: pastIso(1)
  }
];

function renderAppRoute(initialPath: string, routes: React.ReactNode) {
  localStorage.setItem('eventora_auth_token', 'valid-token');
  vi.spyOn(authApi, 'me').mockResolvedValue({
    user: {
      id: 'u-1',
      name: 'Ananya Rao',
      email: 'ananya@eventora.local',
      role: 'USER',
      createdAt: pastIso(5)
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

describe('Event Discovery, Search, Details, Booking & Cancellation UI', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders events, disables sold-out booking buttons, and executes backend search filters', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue({ events: sampleEvents });
    const searchSpy = vi.spyOn(eventsApi, 'search').mockImplementation(async (params) => {
      if (params.name === 'nonexistent') {
        return {
          events: [],
          pagination: { page: 1, limit: 12, total: 0, totalPages: 1 }
        };
      }
      if (params.category === 'Technology') {
        return {
          events: [sampleEvents[1]],
          pagination: { page: 1, limit: 12, total: 1, totalPages: 1 }
        };
      }
      return {
        events: sampleEvents,
        pagination: { page: 1, limit: 12, total: 2, totalPages: 1 }
      };
    });

    renderAppRoute(
      '/',
      <Routes>
        <Route path="/" element={<HomePage />} />
      </Routes>
    );

    expect(await screen.findAllByText('Indiranagar Indie Live')).not.toHaveLength(0);
    expect(screen.getAllByText('Sold Out Tech Summit')).not.toHaveLength(0);

    const soldOutButton = screen.getByRole('button', { name: /sold out/i });
    expect(soldOutButton).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /^Technology$/i }));
    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'Technology' }),
        expect.any(AbortSignal)
      );
    });

    const searchInput = screen.getByPlaceholderText(/search by event name/i);
    await user.type(searchInput, 'nonexistent');

    expect(await screen.findByText(/no matching events found/i)).toBeInTheDocument();
  });

  it('updates ticket quantity, calculates preview total, books tickets, and handles 409 conflicts', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'getById').mockResolvedValue({ event: sampleEvents[0] });
    const bookSpy = vi
      .spyOn(bookingsApi, 'bookTickets')
      .mockRejectedValueOnce(new ApiClientError('Only 1 seat(s) available', 409, 'INSUFFICIENT_SEATS'))
      .mockResolvedValueOnce({
        booking: {
          id: 'bk-1',
          bookingReference: 'EVT-99AA11BB',
          userId: 'u-1',
          eventId: 'evt-1',
          tickets: 2,
          unitPrice: 750,
          totalPrice: 1500,
          status: 'CONFIRMED',
          bookedAt: new Date().toISOString(),
          cancelledAt: null,
          event: {
            id: 'evt-1',
            eventCode: 'EVT-MUS-1',
            name: 'Indiranagar Indie Live',
            venue: 'Indiranagar Loft, Bengaluru',
            category: 'Music',
            dateTime: sampleEvents[0].dateTime,
            imageUrl: null,
            isDeleted: false
          }
        }
      });

    renderAppRoute(
      '/events/evt-1',
      <Routes>
        <Route path="/events/:id" element={<EventDetailsPage />} />
      </Routes>
    );

    expect(await screen.findByRole('heading', { name: 'Indiranagar Indie Live' })).toBeInTheDocument();

    const plusBtn = screen.getByRole('button', { name: /increase ticket quantity/i });
    await user.click(plusBtn);
    expect(screen.getByLabelText(/^ticket quantity$/i)).toHaveValue(2);
    expect(screen.getAllByText(/1,500/)).not.toHaveLength(0);

    await user.click(screen.getByRole('button', { name: /book 2 tickets/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    // First attempt triggers 409 insufficient seats
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 seat(s) available');

    // Second attempt succeeds
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByText('EVT-99AA11BB')).toBeInTheDocument();
    expect(bookSpy).toHaveBeenCalledWith('evt-1', 2);
  });

  it('shows cancel button only for eligible upcoming confirmed bookings and cancels via confirmation dialog', async () => {
    const user = userEvent.setup();
    const initialBookings: BookingDto[] = [
      {
        id: 'bk-upcoming',
        bookingReference: 'EVT-UP100',
        userId: 'u-1',
        eventId: 'evt-1',
        tickets: 2,
        unitPrice: 750,
        totalPrice: 1500,
        status: 'CONFIRMED',
        bookedAt: pastIso(1),
        cancelledAt: null,
        event: {
          id: 'evt-1',
          eventCode: 'EVT-MUS-1',
          name: 'Upcoming Music Night',
          venue: 'Indiranagar Loft',
          category: 'Music',
          dateTime: futureIso(5),
          imageUrl: null,
          isDeleted: false
        }
      },
      {
        id: 'bk-past',
        bookingReference: 'EVT-PA200',
        userId: 'u-1',
        eventId: 'evt-past',
        tickets: 1,
        unitPrice: 500,
        totalPrice: 500,
        status: 'CONFIRMED',
        bookedAt: pastIso(10),
        cancelledAt: null,
        event: {
          id: 'evt-past',
          eventCode: 'EVT-PAST-1',
          name: 'Completed Acoustic Show',
          venue: 'Ulsoor Lake',
          category: 'Music',
          dateTime: pastIso(2),
          imageUrl: null,
          isDeleted: false
        }
      }
    ];

    vi.spyOn(bookingsApi, 'getMyBookings').mockResolvedValue({ bookings: initialBookings });
    const cancelSpy = vi.spyOn(bookingsApi, 'cancelBooking').mockResolvedValueOnce({
      booking: {
        ...initialBookings[0],
        status: 'CANCELLED',
        cancelledAt: new Date().toISOString()
      }
    });

    renderAppRoute(
      '/bookings',
      <Routes>
        <Route path="/bookings" element={<MyBookingsPage />} />
      </Routes>
    );

    expect(await screen.findByText('Upcoming Music Night')).toBeInTheDocument();
    expect(screen.getByText('Completed Acoustic Show')).toBeInTheDocument();

    // Exactly one Cancel Booking button (only the upcoming confirmed booking)
    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /yes, cancel booking/i }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith('bk-upcoming');
    });
  });
});
