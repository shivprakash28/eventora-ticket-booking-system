import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Eye,
  Pencil,
  Plus,
  PlusSquare,
  Search,
  Trash2
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { EventImage } from '../../components/ui/EventImage';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../context/ToastContext';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminApi } from '../../services/adminApi';
import { ApiClientError } from '../../services/apiClient';
import { eventsApi } from '../../services/eventsApi';
import { queryKeys } from '../../services/queryKeys';
import { EVENT_CATEGORIES, EventDto } from '../../types/api';
import { formatEventDate, formatINR, getAvailabilityMeta } from '../../utils/format';

export function AdminEventsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [seatsEvent, setSeatsEvent] = useState<EventDto | null>(null);
  const [seatsInput, setSeatsInput] = useState('25');
  const [seatsError, setSeatsError] = useState<string | null>(null);

  const [deleteEventTarget, setDeleteEventTarget] = useState<EventDto | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: queryKeys.admin.events(),
    queryFn: () => adminApi.listAllEvents()
  });

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) => eventsApi.addSeats(id, seats),
    onSuccess: (res) => {
      showToast(`Added seats to ${res.event.name}`, 'success');
      setSeatsEvent(null);
      setSeatsError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.events() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.analytics() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
    onError: (err) => {
      setSeatsError(err instanceof ApiClientError ? err.message : 'Failed to add seats');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => eventsApi.remove(id),
    onSuccess: () => {
      showToast('Event archived and hidden from discovery', 'success');
      setDeleteEventTarget(null);
      setDeleteError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.events() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.analytics() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
    onError: (err) => {
      setDeleteError(
        err instanceof ApiClientError ? err.message : 'Unable to delete event right now.'
      );
    }
  });

  const filteredEvents = useMemo(() => {
    const list = eventsQuery.data?.events ?? [];
    const term = searchTerm.trim().toLowerCase();
    return list.filter((evt) => {
      const matchesCategory =
        !categoryFilter || evt.category.toLowerCase() === categoryFilter.toLowerCase();
      const matchesTerm =
        !term ||
        evt.name.toLowerCase().includes(term) ||
        evt.eventCode.toLowerCase().includes(term) ||
        evt.venue.toLowerCase().includes(term);
      return matchesCategory && matchesTerm;
    });
  }, [eventsQuery.data, searchTerm, categoryFilter]);

  const parsedAdditionalSeats = Math.floor(Number(seatsInput));
  const isValidAdditionalSeats =
    Number.isInteger(Number(seatsInput)) && parsedAdditionalSeats >= 1;

  return (
    <AdminLayout>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Event Management</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Create, edit, expand seat capacity, or safely archive eligible events.
          </p>
        </div>
        <Link to="/admin/events/new">
          <Button>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Event
          </Button>
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter by code, name, or venue..."
            aria-label="Filter admin events"
            className="h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white pl-9 pr-3 text-sm focus:border-[#6D5DFB] focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm focus:border-[#6D5DFB] focus:outline-none sm:w-48"
        >
          <option value="">All Categories</option>
          {EVENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-6">
        {eventsQuery.isLoading ? (
          <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />
        ) : eventsQuery.isError ? (
          <ErrorState
            message={eventsQuery.error.message}
            onRetry={() => void eventsQuery.refetch()}
          />
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            title="No events match your filter"
            description="Create a new event or clear your search filter."
            action={
              <Link to="/admin/events/new">
                <Button>Create Event</Button>
              </Link>
            }
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-xs md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B] uppercase">
                  <tr>
                    <th className="px-2.5 py-3">Event</th>
                    <th className="px-2 py-3">Code</th>
                    <th className="px-2 py-3">Category</th>
                    <th className="px-2 py-3">Date</th>
                    <th className="px-2 py-3">Price</th>
                    <th className="px-2 py-3">Seats</th>
                    <th className="px-2 py-3">Status</th>
                    <th className="px-2.5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredEvents.map((evt) => {
                    const availability = getAvailabilityMeta(
                      evt.seatsAvailable,
                      evt.totalSeats,
                      evt.dateTime
                    );
                    return (
                      <tr key={evt.id} className="hover:bg-slate-50/70">
                        <td className="px-2.5 py-2.5">
                          <div className="flex items-center gap-2">
                            <EventImage
                              src={evt.imageUrl}
                              category={evt.category}
                              alt={evt.name}
                              className="hidden h-9 w-12 shrink-0 rounded-lg xl:block"
                            />
                            <div className="min-w-0 max-w-36">
                              <p className="truncate font-semibold text-[#111827]">{evt.name}</p>
                              <p className="truncate text-[11px] text-[#64748B]">{evt.venue}</p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-2 py-2.5 font-mono text-[11px] text-[#64748B]">
                          {evt.eventCode}
                        </td>
                        <td className="whitespace-nowrap px-2 py-2.5">
                          <Badge tone="primary">{evt.category}</Badge>
                        </td>
                        <td className="whitespace-nowrap px-2 py-2.5 text-[#64748B]">
                          {formatEventDate(evt.dateTime)}
                        </td>
                        <td className="whitespace-nowrap px-2 py-2.5 font-semibold text-[#111827]">
                          {formatINR(evt.ticketPrice)}
                        </td>
                        <td className="whitespace-nowrap px-2 py-2.5">
                          <span className="font-bold text-[#111827]">{evt.seatsAvailable}</span> /{' '}
                          {evt.totalSeats}
                        </td>
                        <td className="whitespace-nowrap px-2 py-2.5">
                          <Badge tone={availability.tone}>{availability.label}</Badge>
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-2.5">
                          <div className="flex items-center justify-end gap-1">
                            <Link to={`/events/${evt.id}`} title="View">
                              <Button variant="ghost" size="sm" aria-label={`View ${evt.name}`}>
                                <Eye className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </Link>
                            <Link to={`/admin/events/${evt.id}/edit`} title="Edit">
                              <Button variant="ghost" size="sm" aria-label={`Edit ${evt.name}`}>
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </Link>
                            <Button
                              variant="outline"
                              size="sm"
                              aria-label={`Add seats for ${evt.name}`}
                              onClick={() => {
                                setSeatsEvent(evt);
                                setSeatsInput('25');
                                setSeatsError(null);
                              }}
                            >
                              <PlusSquare className="h-3.5 w-3.5" aria-hidden="true" />
                              Seats
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              aria-label={`Delete ${evt.name}`}
                              title="Delete event"
                              onClick={() => {
                                setDeleteEventTarget(evt);
                                setDeleteError(null);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-4 md:hidden">
              {filteredEvents.map((evt) => {
                const availability = getAvailabilityMeta(
                  evt.seatsAvailable,
                  evt.totalSeats,
                  evt.dateTime
                );
                return (
                  <div
                    key={evt.id}
                    className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-start gap-3">
                      <EventImage
                        src={evt.imageUrl}
                        category={evt.category}
                        alt={evt.name}
                        className="h-16 w-20 shrink-0 rounded-lg"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-[#64748B]">{evt.eventCode}</span>
                          <Badge tone={availability.tone}>{availability.label}</Badge>
                        </div>
                        <p className="mt-1 truncate font-bold text-[#111827]">{evt.name}</p>
                        <p className="text-xs text-[#64748B]">
                          {formatINR(evt.ticketPrice)} &bull; {evt.seatsAvailable}/{evt.totalSeats} seats
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-3">
                      <Link to={`/admin/events/${evt.id}/edit`}>
                        <Button variant="outline" size="sm">
                          Edit
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSeatsEvent(evt);
                          setSeatsInput('25');
                          setSeatsError(null);
                        }}
                      >
                        Add Seats
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          setDeleteEventTarget(evt);
                          setDeleteError(null);
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add Seats Dialog */}
      <Modal
        open={Boolean(seatsEvent)}
        onClose={() => {
          if (!addSeatsMutation.isPending) setSeatsEvent(null);
        }}
        title="Add Seat Capacity"
        description={seatsEvent ? `${seatsEvent.name} (${seatsEvent.eventCode})` : undefined}
      >
        {seatsEvent && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!isValidAdditionalSeats) {
                setSeatsError('Enter a positive whole number of seats');
                return;
              }
              addSeatsMutation.mutate({ id: seatsEvent.id, seats: parsedAdditionalSeats });
            }}
            className="space-y-4"
          >
            {seatsError && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/10 px-3.5 py-2.5 text-sm font-medium text-[#DC2626]"
              >
                {seatsError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-sm">
              <div>
                <span className="block text-xs text-[#64748B]">Current Total Capacity</span>
                <span className="font-bold text-[#111827]">{seatsEvent.totalSeats}</span>
              </div>
              <div>
                <span className="block text-xs text-[#64748B]">Current Available</span>
                <span className="font-bold text-[#111827]">{seatsEvent.seatsAvailable}</span>
              </div>
            </div>

            <Input
              label="Additional seats"
              type="number"
              min={1}
              step={1}
              value={seatsInput}
              onChange={(e) => {
                setSeatsInput(e.target.value);
                setSeatsError(null);
              }}
            />

            <div className="flex items-center justify-between rounded-xl border border-[#6D5DFB]/20 bg-[#6D5DFB]/5 px-4 py-3 text-sm">
              <span className="text-[#64748B]">Resulting total capacity</span>
              <span className="font-bold text-[#6D5DFB]">
                {isValidAdditionalSeats
                  ? seatsEvent.totalSeats + parsedAdditionalSeats
                  : seatsEvent.totalSeats}
              </span>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSeatsEvent(null)}
                disabled={addSeatsMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" isLoading={addSeatsMutation.isPending}>
                Confirm Add Seats
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Delete Event Dialog */}
      <Modal
        open={Boolean(deleteEventTarget)}
        onClose={() => {
          if (!deleteMutation.isPending) setDeleteEventTarget(null);
        }}
        title="Archive Event?"
        description={
          deleteEventTarget
            ? `${deleteEventTarget.name} (${deleteEventTarget.eventCode})`
            : undefined
        }
      >
        {deleteEventTarget && (
          <div className="space-y-4">
            {deleteError && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/10 px-3.5 py-2.5 text-sm font-medium text-[#DC2626]"
              >
                {deleteError}
              </div>
            )}

            <p className="text-sm leading-relaxed text-[#64748B]">
              Archiving hides this event from public discovery and blocks future bookings while{' '}
              <strong className="text-[#111827]">preserving all historical booking records</strong>.
              Upcoming events with active confirmed bookings cannot be deleted until ticket holders
              cancel their bookings.
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                variant="outline"
                disabled={deleteMutation.isPending}
                onClick={() => setDeleteEventTarget(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                isLoading={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteEventTarget.id)}
              >
                Confirm Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
