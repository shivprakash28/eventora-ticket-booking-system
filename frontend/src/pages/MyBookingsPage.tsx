import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, MapPin, Ticket, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { EventImage } from '../components/ui/EventImage';
import { Modal } from '../components/ui/Modal';
import { BookingCardSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import { DigitalTicketModal } from '../features/bookings/DigitalTicketModal';
import { MainLayout } from '../layouts/MainLayout';
import { ApiClientError } from '../services/apiClient';
import { bookingsApi } from '../services/bookingsApi';
import { queryKeys } from '../services/queryKeys';
import { BookingDto } from '../types/api';
import { formatEventDateTime, formatINR, isBookingCancellable } from '../utils/format';

type BookingTab = 'ALL' | 'UPCOMING' | 'PAST' | 'CANCELLED';

export function MyBookingsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<BookingTab>('ALL');
  const [bookingToCancel, setBookingToCancel] = useState<BookingDto | null>(null);
  const [ticketBooking, setTicketBooking] = useState<BookingDto | null>(null);

  const bookingsQuery = useQuery({
    queryKey: queryKeys.bookings.me(),
    queryFn: () => bookingsApi.getMyBookings()
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) => bookingsApi.cancelBooking(bookingId),
    onSuccess: (res) => {
      showToast(
        `Booking ${res.booking.bookingReference} cancelled and seats restored`,
        'success'
      );
      setBookingToCancel(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.bookings.me() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiClientError ? err.message : 'Unable to cancel booking right now.';
      showToast(msg, 'error');
    }
  });

  const categorized = useMemo(() => {
    const all = bookingsQuery.data?.bookings ?? [];
    const now = Date.now();
    const upcoming = all.filter(
      (b) => b.status === 'CONFIRMED' && new Date(b.event.dateTime).getTime() > now
    );
    const past = all.filter(
      (b) => b.status === 'CONFIRMED' && new Date(b.event.dateTime).getTime() <= now
    );
    const cancelled = all.filter((b) => b.status === 'CANCELLED');
    return { all, upcoming, past, cancelled };
  }, [bookingsQuery.data]);

  const visibleBookings =
    activeTab === 'UPCOMING'
      ? categorized.upcoming
      : activeTab === 'PAST'
        ? categorized.past
        : activeTab === 'CANCELLED'
          ? categorized.cancelled
          : categorized.all;

  const tabs: { key: BookingTab; label: string; count: number }[] = [
    { key: 'ALL', label: 'All Bookings', count: categorized.all.length },
    { key: 'UPCOMING', label: 'Upcoming', count: categorized.upcoming.length },
    { key: 'PAST', label: 'Past', count: categorized.past.length },
    { key: 'CANCELLED', label: 'Cancelled', count: categorized.cancelled.length }
  ];

  return (
    <MainLayout>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              My Bookings
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">
              View your digital passes, booking history, and manage eligible cancellations.
            </p>
          </div>
          <Link to="/">
            <Button variant="outline" size="sm">
              Discover More Events
            </Button>
          </Link>
        </div>

        {/* Filter Tabs */}
        <div
          role="tablist"
          aria-label="Booking categories"
          className="mt-6 flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#6D5DFB] text-white'
                    : 'bg-white text-[#64748B] border border-[#E2E8F0] hover:text-[#111827]'
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-[#111827]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 space-y-4">
          {bookingsQuery.isLoading ? (
            Array.from({ length: 3 }).map((_, idx) => <BookingCardSkeleton key={idx} />)
          ) : bookingsQuery.isError ? (
            <ErrorState
              message={bookingsQuery.error.message}
              onRetry={() => void bookingsQuery.refetch()}
            />
          ) : visibleBookings.length === 0 ? (
            <EmptyState
              title="No bookings in this view"
              description="Reserved tickets and past booking history will appear here."
              action={
                <Link to="/">
                  <Button>Browse Events</Button>
                </Link>
              }
            />
          ) : (
            visibleBookings.map((booking) => {
              const cancellable = isBookingCancellable(
                booking.status,
                booking.event.dateTime,
                booking.event.isDeleted
              );
              const isConfirmed = booking.status === 'CONFIRMED';

              return (
                <article
                  key={booking.id}
                  className="flex flex-col gap-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:flex-row"
                >
                  <div className="aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl bg-[#0B1020] sm:h-36 sm:w-48">
                    <EventImage
                      src={booking.event.imageUrl}
                      category={booking.event.category}
                      alt={booking.event.name}
                      className="h-full w-full"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#6D5DFB]">
                          {booking.bookingReference}
                        </span>
                        <div className="flex items-center gap-2">
                          <Badge tone={isConfirmed ? 'success' : 'danger'}>
                            {booking.status}
                          </Badge>
                          {booking.event.isDeleted && (
                            <Badge tone="neutral">Event archived</Badge>
                          )}
                        </div>
                      </div>

                      <h2 className="mt-1.5 text-lg font-bold text-[#111827]">
                        {booking.event.name}
                      </h2>

                      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#64748B]">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#6D5DFB]" aria-hidden="true" />
                          {formatEventDateTime(booking.event.dateTime)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#6D5DFB]" aria-hidden="true" />
                          {booking.event.venue}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-3">
                      <div className="flex flex-wrap gap-6 text-xs">
                        <div>
                          <span className="block text-[#64748B]">Tickets</span>
                          <span className="font-bold text-[#111827]">{booking.tickets}</span>
                        </div>
                        <div>
                          <span className="block text-[#64748B]">Total value</span>
                          <span className="font-bold text-[#111827]">
                            {formatINR(booking.totalPrice)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[#64748B]">Booked on</span>
                          <span className="font-medium text-[#111827]">
                            {formatEventDateTime(booking.bookedAt)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isConfirmed && !booking.event.isDeleted && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setTicketBooking(booking)}
                          >
                            <Ticket className="h-4 w-4" aria-hidden="true" />
                            View Ticket
                          </Button>
                        )}
                        {cancellable && (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setBookingToCancel(booking)}
                          >
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            Cancel Booking
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Cancellation Confirmation Dialog */}
      <Modal
        open={Boolean(bookingToCancel)}
        onClose={() => {
          if (!cancelMutation.isPending) setBookingToCancel(null);
        }}
        title="Cancel Reservation?"
        description="This action cannot be undone."
      >
        {bookingToCancel && (
          <div className="space-y-4">
            <p className="text-sm text-[#64748B]">
              Cancelling booking{' '}
              <span className="font-mono font-bold text-[#111827]">
                {bookingToCancel.bookingReference}
              </span>{' '}
              for <strong className="text-[#111827]">{bookingToCancel.event.name}</strong> will
              mark it as cancelled and immediately return{' '}
              <strong className="text-[#111827]">{bookingToCancel.tickets}</strong> reserved{' '}
              {bookingToCancel.tickets === 1 ? 'seat' : 'seats'} back to public availability.
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                variant="outline"
                disabled={cancelMutation.isPending}
                onClick={() => setBookingToCancel(null)}
              >
                Keep Booking
              </Button>
              <Button
                variant="danger"
                isLoading={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate(bookingToCancel.id)}
              >
                Yes, Cancel Booking
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <DigitalTicketModal booking={ticketBooking} onClose={() => setTicketBooking(null)} />
    </MainLayout>
  );
}
