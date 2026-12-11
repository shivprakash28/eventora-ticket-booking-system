import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  ChevronRight,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Ticket,
  Users
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/ErrorState';
import { EventImage } from '../components/ui/EventImage';
import { BookingConfirmModal } from '../features/bookings/BookingConfirmModal';
import { DigitalTicketModal } from '../features/bookings/DigitalTicketModal';
import { CategoryIcon } from '../features/events/CategoryIcons';
import { MainLayout } from '../layouts/MainLayout';
import { eventsApi } from '../services/eventsApi';
import { queryKeys } from '../services/queryKeys';
import { BookingDto } from '../types/api';
import {
  calculateBookingTotal,
  formatEventDateTime,
  formatINR,
  getAvailabilityMeta
} from '../utils/format';

export function EventDetailsPage() {
  const { id = '' } = useParams();
  const [quantity, setQuantity] = useState(1);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [ticketBooking, setTicketBooking] = useState<BookingDto | null>(null);

  const eventQuery = useQuery({
    queryKey: queryKeys.events.detail(id),
    queryFn: () => eventsApi.getById(id),
    enabled: Boolean(id)
  });

  const event = eventQuery.data?.event;

  useEffect(() => {
    if (event) {
      setQuantity((prev) => {
        if (event.seatsAvailable <= 0) return 1;
        return Math.min(Math.max(1, prev), event.seatsAvailable);
      });
    }
  }, [event]);

  if (eventQuery.isLoading) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
          <div className="mt-6 grid gap-8 lg:grid-cols-3">
            <div className="h-96 animate-pulse rounded-2xl bg-slate-200 lg:col-span-2" />
            <div className="h-80 animate-pulse rounded-2xl bg-slate-200" />
          </div>
        </div>
      </MainLayout>
    );
  }

  if (eventQuery.isError || !event) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
          <ErrorState
            title="Event unavailable"
            message={
              eventQuery.error?.message ||
              'This event could not be found or is no longer active.'
            }
            onRetry={() => void eventQuery.refetch()}
          />
          <div className="mt-6 text-center">
            <Link to="/" className="text-sm font-semibold text-[#6D5DFB] hover:underline">
              &larr; Back to upcoming events
            </Link>
          </div>
        </div>
      </MainLayout>
    );
  }

  const availability = getAvailabilityMeta(event.seatsAvailable, event.totalSeats, event.dateTime);
  const previewTotal = calculateBookingTotal(event.ticketPrice, quantity);

  return (
    <MainLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
          <Link to="/" className="inline-flex items-center gap-1 font-medium hover:text-[#111827]">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Discover
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <Link
            to={`/?category=${encodeURIComponent(event.category)}#discover`}
            className="hover:text-[#111827]"
          >
            {event.category}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="truncate font-semibold text-[#111827]">{event.name}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Main Event Details */}
          <div className="space-y-6 lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#0B1020] shadow-xs">
              <div className="aspect-[16/9] w-full">
                <EventImage
                  src={event.imageUrl}
                  category={event.category}
                  alt={`${event.name} at ${event.venue}`}
                  className="h-full w-full"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs sm:p-8">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge tone="primary">
                  <CategoryIcon category={event.category} className="h-3.5 w-3.5" />
                  {event.category}
                </Badge>
                <Badge tone={availability.tone}>{availability.label}</Badge>
                <span className="text-xs font-medium text-[#64748B]">{event.eventCode}</span>
              </div>

              <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
                {event.name}
              </h1>

              <div className="mt-5 grid gap-4 border-y border-[#E2E8F0] py-5 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6D5DFB]/10 text-[#6D5DFB]">
                    <Calendar className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-medium text-[#64748B]">Date & Time</p>
                    <p className="text-sm font-semibold text-[#111827]">
                      {formatEventDateTime(event.dateTime)}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6D5DFB]/10 text-[#6D5DFB]">
                    <MapPin className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-medium text-[#64748B]">Venue</p>
                    <p className="text-sm font-semibold text-[#111827]">{event.venue}</p>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <h2 className="text-base font-bold text-[#111827]">About this event</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#64748B]">
                  {event.description || 'Details will be shared with registered attendees.'}
                </p>
              </div>
            </div>
          </div>

          {/* Sticky Booking Panel */}
          <aside className="lg:col-span-4">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm lg:sticky lg:top-24">
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-xs font-medium text-[#64748B]">Ticket price</span>
                  <p className="text-2xl font-bold text-[#111827]">
                    {formatINR(event.ticketPrice)}
                  </p>
                </div>
                <Badge tone={availability.tone}>{availability.label}</Badge>
              </div>

              <div className="mt-4 space-y-2 rounded-xl bg-[#F8FAFC] p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#64748B]">
                    <Users className="h-3.5 w-3.5 text-[#6D5DFB]" aria-hidden="true" />
                    Available seats
                  </span>
                  <span className="font-bold text-[#111827]">
                    {event.seatsAvailable} / {event.totalSeats}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#6D5DFB] transition-all"
                    style={{ width: `${availability.percentAvailable}%` }}
                  />
                </div>
              </div>

              <div className="mt-5">
                <label
                  htmlFor="ticket-quantity-input"
                  className="block text-sm font-medium text-[#111827]"
                >
                  Ticket quantity
                </label>

                <div className="mt-2 flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    aria-label="Decrease ticket quantity"
                    disabled={!availability.isBookable || quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </Button>

                  <input
                    id="ticket-quantity-input"
                    aria-label="Ticket quantity"
                    type="number"
                    min={1}
                    max={Math.max(1, event.seatsAvailable)}
                    disabled={!availability.isBookable}
                    value={quantity}
                    onChange={(e) => {
                      const val = Math.floor(Number(e.target.value));
                      if (Number.isNaN(val)) return;
                      setQuantity(Math.min(Math.max(1, val), Math.max(1, event.seatsAvailable)));
                    }}
                    className="h-10 w-full rounded-[11px] border border-[#E2E8F0] text-center text-sm font-bold text-[#111827] focus:border-[#6D5DFB] focus:outline-none disabled:bg-slate-100"
                  />

                  <Button
                    type="button"
                    variant="outline"
                    aria-label="Increase ticket quantity"
                    disabled={!availability.isBookable || quantity >= event.seatsAvailable}
                    onClick={() =>
                      setQuantity((q) => Math.min(event.seatsAvailable, q + 1))
                    }
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              <div className="mt-5 space-y-2 border-t border-[#E2E8F0] pt-4 text-sm">
                <div className="flex justify-between text-[#64748B]">
                  <span>
                    {formatINR(event.ticketPrice)} &times; {quantity}
                  </span>
                  <span>{formatINR(previewTotal)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#111827]">
                  <span>Total booking value</span>
                  <span className="text-[#6D5DFB]">{formatINR(previewTotal)}</span>
                </div>
              </div>

              <Button
                size="lg"
                className="mt-5 w-full"
                disabled={!availability.isBookable}
                onClick={() => setBookingModalOpen(true)}
              >
                <Ticket className="h-4 w-4" aria-hidden="true" />
                {availability.isBookable
                  ? `Book ${quantity} ${quantity === 1 ? 'Ticket' : 'Tickets'}`
                  : availability.label}
              </Button>

              <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-[#64748B]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
                Atomic seat reservation &bull; Free cancellation before start
              </p>
            </div>
          </aside>
        </div>
      </div>

      <BookingConfirmModal
        event={event}
        initialQuantity={quantity}
        open={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        onViewTicket={(booking) => setTicketBooking(booking)}
      />

      <DigitalTicketModal booking={ticketBooking} onClose={() => setTicketBooking(null)} />
    </MainLayout>
  );
}
