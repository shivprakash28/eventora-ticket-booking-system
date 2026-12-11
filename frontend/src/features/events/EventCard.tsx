import { Calendar, MapPin, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EventImage } from '../../components/ui/EventImage';
import { EventDto } from '../../types/api';
import { formatEventDateTime, formatINR, getAvailabilityMeta } from '../../utils/format';
import { CategoryIcon } from './CategoryIcons';

interface EventCardProps {
  event: EventDto;
  onQuickBook?: (event: EventDto) => void;
}

export function EventCard({ event, onQuickBook }: EventCardProps) {
  const availability = getAvailabilityMeta(event.seatsAvailable, event.totalSeats, event.dateTime);

  const barColor =
    availability.tone === 'danger'
      ? 'bg-[#DC2626]'
      : availability.tone === 'warning'
        ? 'bg-[#D97706]'
        : availability.tone === 'success'
          ? 'bg-[#16A34A]'
          : 'bg-slate-400';

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs transition-shadow hover:shadow-md">
      <Link to={`/events/${event.id}`} className="relative block aspect-[16/10] overflow-hidden bg-[#0B1020]">
        <EventImage
          src={event.imageUrl}
          category={event.category}
          alt={`${event.name} at ${event.venue}`}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute top-3 left-3">
          <Badge tone="primary" className="bg-white/95 backdrop-blur-xs">
            <CategoryIcon category={event.category} className="h-3.5 w-3.5" />
            {event.category}
          </Badge>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#64748B]">{event.eventCode}</span>
          <Badge tone={availability.tone}>{availability.label}</Badge>
        </div>

        <Link to={`/events/${event.id}`} className="mt-2 block">
          <h3 className="line-clamp-2 text-base font-bold leading-snug text-[#111827] group-hover:text-[#6D5DFB]">
            {event.name}
          </h3>
        </Link>

        <div className="mt-3 space-y-1.5 text-xs text-[#64748B]">
          <p className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#6D5DFB]" aria-hidden="true" />
            <span>{formatEventDateTime(event.dateTime)}</span>
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#6D5DFB]" aria-hidden="true" />
            <span className="truncate">{event.venue}</span>
          </p>
        </div>

        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1 font-medium text-[#64748B]">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              {event.seatsAvailable} / {event.totalSeats} seats left
            </span>
            <span className="font-semibold text-[#111827]">{availability.percentAvailable}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${barColor}`}
              style={{ width: `${availability.percentAvailable}%` }}
            />
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4 mt-5">
          <div>
            <span className="block text-[11px] font-medium text-[#64748B]">Per ticket</span>
            <span className="text-lg font-bold text-[#111827]">{formatINR(event.ticketPrice)}</span>
          </div>

          <div className="flex items-center gap-2">
            <Link to={`/events/${event.id}`}>
              <Button variant="outline" size="sm">
                Details
              </Button>
            </Link>
            {onQuickBook ? (
              <Button
                size="sm"
                disabled={!availability.isBookable}
                onClick={() => onQuickBook(event)}
              >
                {availability.isBookable ? 'Book Now' : availability.label}
              </Button>
            ) : (
              <Link to={`/events/${event.id}`}>
                <Button size="sm" disabled={!availability.isBookable}>
                  {availability.isBookable ? 'Book Now' : availability.label}
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
