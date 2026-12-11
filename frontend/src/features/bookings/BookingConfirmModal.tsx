import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, CheckCircle2, MapPin, Ticket } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EventImage } from '../../components/ui/EventImage';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../context/ToastContext';
import { ApiClientError } from '../../services/apiClient';
import { bookingsApi } from '../../services/bookingsApi';
import { queryKeys } from '../../services/queryKeys';
import { BookingDto, EventDto } from '../../types/api';
import { calculateBookingTotal, formatEventDateTime, formatINR } from '../../utils/format';

interface BookingConfirmModalProps {
  event: EventDto | null;
  initialQuantity?: number;
  open: boolean;
  onClose: () => void;
  onViewTicket?: (booking: BookingDto) => void;
}

export function BookingConfirmModal({
  event,
  initialQuantity = 1,
  open,
  onClose,
  onViewTicket
}: BookingConfirmModalProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [quantity, setQuantity] = useState(initialQuantity);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingDto | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setQuantity(initialQuantity);
      setConfirmedBooking(null);
      setErrorMsg(null);
    }
  }, [open, initialQuantity, event?.id]);

  const mutation = useMutation({
    mutationFn: ({ eventId, tickets }: { eventId: string; tickets: number }) =>
      bookingsApi.bookTickets(eventId, tickets),
    onSuccess: (data) => {
      setConfirmedBooking(data.booking);
      setErrorMsg(null);
      showToast(`Booking confirmed (${data.booking.bookingReference})`, 'success');
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.bookings.me() });
    },
    onError: (err) => {
      const message =
        err instanceof ApiClientError
          ? err.message
          : 'Unable to complete booking. Please try again.';
      setErrorMsg(message);
      // Refresh event availability in case another user booked the remaining seats
      if (event) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.events.detail(event.id) });
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    }
  });

  if (!event) return null;

  const estimatedTotal = calculateBookingTotal(event.ticketPrice, quantity);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={confirmedBooking ? 'Booking Confirmed' : 'Confirm Your Reservation'}
      description={
        confirmedBooking
          ? 'Your seats are reserved. Save your booking reference for your records.'
          : 'Review your seat selection before confirming.'
      }
    >
      {confirmedBooking ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-[#16A34A]/25 bg-[#16A34A]/10 p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[#111827]">
                {confirmedBooking.tickets}{' '}
                {confirmedBooking.tickets === 1 ? 'ticket' : 'tickets'} reserved for{' '}
                {confirmedBooking.event.name}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Booking Reference:{' '}
                <span className="font-mono font-bold text-[#111827]">
                  {confirmedBooking.bookingReference}
                </span>
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm">
            <div>
              <dt className="text-xs text-[#64748B]">Tickets</dt>
              <dd className="font-semibold text-[#111827]">{confirmedBooking.tickets}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Unit Price</dt>
              <dd className="font-semibold text-[#111827]">
                {formatINR(confirmedBooking.unitPrice)}
              </dd>
            </div>
            <div className="col-span-2 border-t border-[#E2E8F0] pt-2.5 flex items-center justify-between">
              <dt className="font-medium text-[#111827]">Total Booking Value</dt>
              <dd className="text-lg font-bold text-[#6D5DFB]">
                {formatINR(confirmedBooking.totalPrice)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap justify-end gap-2.5">
            {onViewTicket && (
              <Button
                variant="outline"
                onClick={() => {
                  const bk = confirmedBooking;
                  onClose();
                  onViewTicket(bk);
                }}
              >
                <Ticket className="h-4 w-4" aria-hidden="true" />
                View Ticket
              </Button>
            )}
            <Link to="/bookings" onClick={onClose}>
              <Button>View My Bookings</Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <EventImage
              src={event.imageUrl}
              category={event.category}
              alt={event.name}
              className="h-20 w-24 shrink-0 rounded-lg"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-[#111827]">{event.name}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-[#64748B]">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#6D5DFB]" aria-hidden="true" />
                {formatEventDateTime(event.dateTime)}
              </p>
              <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-[#64748B]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#6D5DFB]" aria-hidden="true" />
                <span className="truncate">{event.venue}</span>
              </p>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/10 px-3.5 py-2.5 text-sm font-medium text-[#DC2626]"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] px-4 py-3">
            <div>
              <span className="block text-sm font-medium text-[#111827]">Ticket Quantity</span>
              <span className="text-xs text-[#64748B]">
                {event.seatsAvailable} seat(s) currently available
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Decrease quantity"
                disabled={quantity <= 1 || mutation.isPending}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                -
              </Button>
              <span className="w-8 text-center text-sm font-bold text-[#111827]">{quantity}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Increase quantity"
                disabled={quantity >= event.seatsAvailable || mutation.isPending}
                onClick={() => setQuantity((q) => Math.min(event.seatsAvailable, q + 1))}
              >
                +
              </Button>
            </div>
          </div>

          <dl className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#64748B]">Unit price</dt>
              <dd className="font-medium text-[#111827]">{formatINR(event.ticketPrice)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#64748B]">Quantity</dt>
              <dd className="font-medium text-[#111827]">{quantity}</dd>
            </div>
            <div className="flex justify-between border-t border-[#E2E8F0] pt-2">
              <dt className="font-semibold text-[#111827]">Total booking value</dt>
              <dd className="text-base font-bold text-[#6D5DFB]">{formatINR(estimatedTotal)}</dd>
            </div>
          </dl>

          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button
              isLoading={mutation.isPending}
              disabled={mutation.isPending || event.seatsAvailable < 1}
              onClick={() => mutation.mutate({ eventId: event.id, tickets: quantity })}
            >
              Confirm Booking
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
