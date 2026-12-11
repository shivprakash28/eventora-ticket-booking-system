const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2
});

export function toNumericPrice(value: number | string): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatINR(value: number | string): string {
  return inrFormatter.format(toNumericPrice(value));
}

export function calculateBookingTotal(unitPrice: number | string, quantity: number): number {
  const paise = Math.round(toNumericPrice(unitPrice) * 100);
  const safeQty = Math.max(0, Math.floor(quantity));
  return (paise * safeQty) / 100;
}

export function formatEventDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

export function formatEventTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatEventDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return `${formatEventDate(iso)} · ${formatEventTime(iso)}`;
}

export function toLocalDateTimeInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function localInputToUtcIso(localValue: string): string {
  const parsed = new Date(localValue);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid date and time');
  }
  return parsed.toISOString();
}

export interface AvailabilityMeta {
  label: 'Sold out' | 'Event started' | 'Limited seats' | 'Available';
  tone: 'danger' | 'neutral' | 'warning' | 'success';
  isBookable: boolean;
  percentAvailable: number;
}

export function getAvailabilityMeta(
  seatsAvailable: number,
  totalSeats: number,
  dateTimeIso: string,
  nowMs = Date.now()
): AvailabilityMeta {
  const hasStarted = new Date(dateTimeIso).getTime() <= nowMs;
  const percentAvailable =
    totalSeats > 0 ? Math.min(100, Math.max(0, Math.round((seatsAvailable / totalSeats) * 100))) : 0;

  if (hasStarted) {
    return { label: 'Event started', tone: 'neutral', isBookable: false, percentAvailable };
  }
  if (seatsAvailable <= 0) {
    return { label: 'Sold out', tone: 'danger', isBookable: false, percentAvailable: 0 };
  }
  if (seatsAvailable <= Math.max(10, Math.floor(totalSeats * 0.25))) {
    return { label: 'Limited seats', tone: 'warning', isBookable: true, percentAvailable };
  }
  return { label: 'Available', tone: 'success', isBookable: true, percentAvailable };
}

export function isBookingCancellable(
  status: string,
  eventDateTimeIso: string,
  isEventDeleted: boolean,
  nowMs = Date.now()
): boolean {
  if (status !== 'CONFIRMED' || isEventDeleted) return false;
  return new Date(eventDateTimeIso).getTime() > nowMs;
}
