import { Calendar, Clock, MapPin, Printer, Ticket } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { BookingDto } from '../../types/api';
import { formatEventDate, formatEventTime, formatINR } from '../../utils/format';

interface DigitalTicketModalProps {
  booking: BookingDto | null;
  onClose: () => void;
}

function DeterministicReferenceMatrix({ reference }: { reference: string }) {
  // Deterministic 9x9 visual pattern derived from bookingReference characters (display only)
  const cells: boolean[] = [];
  for (let i = 0; i < 81; i++) {
    const ch = reference.charCodeAt(i % reference.length) || 65;
    cells.push(((ch * (i + 7)) % 11) > 4);
  }

  return (
    <svg
      viewBox="0 0 90 90"
      className="h-24 w-24 rounded-lg border border-[#E2E8F0] bg-white p-1.5"
      role="img"
      aria-label={`Reference pattern for booking ${reference}`}
    >
      {cells.map((filled, idx) => {
        if (!filled) return null;
        const x = (idx % 9) * 10;
        const y = Math.floor(idx / 9) * 10;
        return <rect key={idx} x={x + 1} y={y + 1} width="8" height="8" rx="1.5" fill="#0B1020" />;
      })}
    </svg>
  );
}

export function DigitalTicketModal({ booking, onClose }: DigitalTicketModalProps) {
  if (!booking) return null;

  const isValidTicket = booking.status === 'CONFIRMED' && !booking.event.isDeleted;

  return (
    <Modal
      open={Boolean(booking)}
      onClose={onClose}
      title="Digital Booking Pass"
      maxWidthClass="max-w-xl"
    >
      {!isValidTicket ? (
        <div className="rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/5 p-5 text-center">
          <Badge tone="danger">Booking Cancelled</Badge>
          <p className="mt-3 text-sm font-medium text-[#111827]">
            This booking ({booking.bookingReference}) is cancelled and is not a valid admission pass.
          </p>
          <Button variant="outline" size="sm" onClick={onClose} className="mt-4">
            Close
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="printable-ticket overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
            <div className="flex items-center justify-between bg-[#0B1020] px-6 py-4 text-white">
              <BrandLogo variant="light" size="sm" />
              <Badge tone="success" className="bg-[#16A34A]/20 text-emerald-300 border-emerald-400/30">
                CONFIRMED
              </Badge>
            </div>

            <div className="p-6">
              <p className="text-xs font-semibold tracking-wider text-[#6D5DFB] uppercase">
                {booking.event.category} · {booking.event.eventCode}
              </p>
              <h3 className="mt-1 text-xl font-bold text-[#111827]">{booking.event.name}</h3>

              <div className="mt-4 grid gap-3 text-sm text-[#64748B] sm:grid-cols-2">
                <div className="flex items-start gap-2">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#6D5DFB]" aria-hidden="true" />
                  <div>
                    <span className="block text-xs font-medium text-[#64748B]">Date</span>
                    <span className="font-semibold text-[#111827]">
                      {formatEventDate(booking.event.dateTime)}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#6D5DFB]" aria-hidden="true" />
                  <div>
                    <span className="block text-xs font-medium text-[#64748B]">Start Time</span>
                    <span className="font-semibold text-[#111827]">
                      {formatEventTime(booking.event.dateTime)}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-2 sm:col-span-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#6D5DFB]" aria-hidden="true" />
                  <div>
                    <span className="block text-xs font-medium text-[#64748B]">Venue</span>
                    <span className="font-semibold text-[#111827]">{booking.event.venue}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Perforated divider */}
            <div className="relative flex items-center px-4">
              <span className="-ml-6 h-5 w-5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC]" />
              <div className="mx-2 flex-1 border-t-2 border-dashed border-[#E2E8F0]" />
              <span className="-mr-6 h-5 w-5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC]" />
            </div>

            <div className="flex flex-col items-start justify-between gap-4 bg-[#F8FAFC] p-6 sm:flex-row sm:items-center">
              <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
                <div>
                  <span className="block text-xs text-[#64748B]">Booking Reference</span>
                  <span className="font-mono text-sm font-bold text-[#111827]">
                    {booking.bookingReference}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-[#64748B]">Tickets</span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#111827]">
                    <Ticket className="h-3.5 w-3.5 text-[#6D5DFB]" aria-hidden="true" />
                    {booking.tickets} {booking.tickets === 1 ? 'Seat' : 'Seats'}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="block text-xs text-[#64748B]">Total Booking Value</span>
                  <span className="text-base font-bold text-[#111827]">
                    {formatINR(booking.totalPrice)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <DeterministicReferenceMatrix reference={booking.bookingReference} />
                <span className="max-w-36 text-center text-[10px] leading-tight text-[#64748B]">
                  Display reference only — not a verified admission credential
                </span>
              </div>
            </div>
          </div>

          <div className="no-print flex justify-end gap-2.5 pt-1">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print / Save as PDF
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
