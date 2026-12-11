import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  Filter,
  Search,
  SlidersHorizontal,
  X
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Modal } from '../components/ui/Modal';
import { EventCardSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { BookingConfirmModal } from '../features/bookings/BookingConfirmModal';
import { DigitalTicketModal } from '../features/bookings/DigitalTicketModal';
import { CategoryIcon } from '../features/events/CategoryIcons';
import { EventCard } from '../features/events/EventCard';
import { useDebounce } from '../hooks/useDebounce';
import { MainLayout } from '../layouts/MainLayout';
import { eventsApi } from '../services/eventsApi';
import { queryKeys } from '../services/queryKeys';
import { BookingDto, EVENT_CATEGORIES, EventDto, SearchEventsParams } from '../types/api';

const HERO_IMAGE_URL =
  'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1600&q=80';

export function HomePage() {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [nameInput, setNameInput] = useState(() => searchParams.get('name') ?? '');
  const [venueInput, setVenueInput] = useState(() => searchParams.get('venue') ?? '');
  const [category, setCategory] = useState(() => searchParams.get('category') ?? '');
  const [startDate, setStartDate] = useState(() => searchParams.get('startDate') ?? '');
  const [endDate, setEndDate] = useState(() => searchParams.get('endDate') ?? '');
  const [minPrice, setMinPrice] = useState(() => searchParams.get('minPrice') ?? '');
  const [maxPrice, setMaxPrice] = useState(() => searchParams.get('maxPrice') ?? '');
  const [sortValue, setSortValue] = useState(() => searchParams.get('sort') ?? 'dateTime:asc');
  const [page, setPage] = useState(() => Number(searchParams.get('page')) || 1);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const [quickBookEvent, setQuickBookEvent] = useState<EventDto | null>(null);
  const [ticketBooking, setTicketBooking] = useState<BookingDto | null>(null);

  const debouncedName = useDebounce(nameInput.trim(), 280);
  const debouncedVenue = useDebounce(venueInput.trim(), 280);
  const lastExternalUrlCategoryRef = useRef(searchParams.get('category') ?? '');

  // Keep category synced only when the URL searchParam changes externally (e.g. navbar menu)
  useEffect(() => {
    const urlCat = searchParams.get('category') ?? '';
    if (urlCat !== lastExternalUrlCategoryRef.current) {
      lastExternalUrlCategoryRef.current = urlCat;
      setCategory(urlCat);
    }
  }, [searchParams]);

  // Sync URL query params cleanly when filter state changes
  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedName) next.set('name', debouncedName);
    if (debouncedVenue) next.set('venue', debouncedVenue);
    if (category) next.set('category', category);
    if (startDate) next.set('startDate', startDate);
    if (endDate) next.set('endDate', endDate);
    if (minPrice) next.set('minPrice', minPrice);
    if (maxPrice) next.set('maxPrice', maxPrice);
    if (sortValue !== 'dateTime:asc') next.set('sort', sortValue);
    if (page > 1) next.set('page', String(page));
    lastExternalUrlCategoryRef.current = category;
    setSearchParams(next, { replace: true });
  }, [
    debouncedName,
    debouncedVenue,
    category,
    startDate,
    endDate,
    minPrice,
    maxPrice,
    sortValue,
    page,
    setSearchParams
  ]);

  const [sortBy, sortOrder] = sortValue.split(':') as [
    'dateTime' | 'ticketPrice' | 'name',
    'asc' | 'desc'
  ];

  const hasInvalidDateRange = Boolean(startDate && endDate && startDate > endDate);
  const hasInvalidPriceRange = Boolean(
    minPrice !== '' && maxPrice !== '' && Number(minPrice) > Number(maxPrice)
  );

  const searchQueryParams: SearchEventsParams = useMemo(
    () => ({
      ...(debouncedName ? { name: debouncedName } : {}),
      ...(debouncedVenue ? { venue: debouncedVenue } : {}),
      ...(category ? { category } : {}),
      ...(startDate ? { startDate: new Date(`${startDate}T00:00:00`).toISOString() } : {}),
      ...(endDate ? { endDate: new Date(`${endDate}T23:59:59`).toISOString() } : {}),
      ...(minPrice !== '' ? { minPrice: Number(minPrice) } : {}),
      ...(maxPrice !== '' ? { maxPrice: Number(maxPrice) } : {}),
      sortBy,
      sortOrder,
      page,
      limit: 12
    }),
    [debouncedName, debouncedVenue, category, startDate, endDate, minPrice, maxPrice, sortBy, sortOrder, page]
  );

  const hasActiveFilters = Boolean(
    debouncedName || debouncedVenue || category || startDate || endDate || minPrice || maxPrice
  );

  const upcomingQuery = useQuery({
    queryKey: queryKeys.events.upcoming(),
    queryFn: () => eventsApi.listUpcoming(),
    enabled: isAuthenticated
  });

  const searchQuery = useQuery({
    queryKey: queryKeys.events.search(searchQueryParams),
    queryFn: ({ signal }) => eventsApi.search(searchQueryParams, signal),
    enabled: isAuthenticated && !hasInvalidDateRange && !hasInvalidPriceRange,
    placeholderData: keepPreviousData
  });

  const featuredEvents = useMemo(() => {
    const list = upcomingQuery.data?.events ?? [];
    return list.filter((e) => e.seatsAvailable > 0).slice(0, 3);
  }, [upcomingQuery.data]);

  const clearAllFilters = () => {
    setNameInput('');
    setVenueInput('');
    setCategory('');
    setStartDate('');
    setEndDate('');
    setMinPrice('');
    setMaxPrice('');
    setSortValue('dateTime:asc');
    setPage(1);
  };

  const renderFilterInputs = () => (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <div>
        <label htmlFor="filter-venue" className="mb-1 block text-xs font-medium text-[#64748B]">
          Venue
        </label>
        <input
          id="filter-venue"
          type="text"
          value={venueInput}
          onChange={(e) => {
            setVenueInput(e.target.value);
            setPage(1);
          }}
          placeholder="e.g. Indiranagar"
          className="h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#111827] focus:border-[#6D5DFB] focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="filter-start" className="mb-1 block text-xs font-medium text-[#64748B]">
          From date
        </label>
        <input
          id="filter-start"
          type="date"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setPage(1);
          }}
          className="h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#111827] focus:border-[#6D5DFB] focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="filter-end" className="mb-1 block text-xs font-medium text-[#64748B]">
          To date
        </label>
        <input
          id="filter-end"
          type="date"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            setPage(1);
          }}
          className="h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#111827] focus:border-[#6D5DFB] focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="filter-min-price" className="mb-1 block text-xs font-medium text-[#64748B]">
          Min price (INR)
        </label>
        <input
          id="filter-min-price"
          type="number"
          min={0}
          value={minPrice}
          onChange={(e) => {
            setMinPrice(e.target.value);
            setPage(1);
          }}
          placeholder="0"
          className="h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#111827] focus:border-[#6D5DFB] focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="filter-max-price" className="mb-1 block text-xs font-medium text-[#64748B]">
          Max price (INR)
        </label>
        <input
          id="filter-max-price"
          type="number"
          min={0}
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(e.target.value);
            setPage(1);
          }}
          placeholder="5000"
          className="h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#111827] focus:border-[#6D5DFB] focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="filter-sort" className="mb-1 block text-xs font-medium text-[#64748B]">
          Sort by
        </label>
        <select
          id="filter-sort"
          value={sortValue}
          onChange={(e) => {
            setSortValue(e.target.value);
            setPage(1);
          }}
          className="h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#111827] focus:border-[#6D5DFB] focus:outline-none"
        >
          <option value="dateTime:asc">Date: Soonest first</option>
          <option value="dateTime:desc">Date: Latest first</option>
          <option value="ticketPrice:asc">Price: Low to high</option>
          <option value="ticketPrice:desc">Price: High to low</option>
          <option value="name:asc">Name: A to Z</option>
        </select>
      </div>
    </div>
  );

  return (
    <MainLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#0B1020] text-white">
        <img
          src={HERO_IMAGE_URL}
          alt="Concert stage lighting over a live audience"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-[#0B1020]/65" />

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-slate-200">
              <Calendar className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
              Discover experiences. Book effortlessly.
            </span>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
              Your next unforgettable experience starts here.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300">
              Explore live concerts, engineering summits, theatre productions, and hands-on workshops with instant, concurrency-safe seat reservations.
            </p>

            {isAuthenticated ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={nameInput}
                    onChange={(e) => {
                      setNameInput(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search by event name..."
                    aria-label="Search events by name"
                    className="h-12 w-full rounded-xl border border-white/15 bg-white pl-10 pr-4 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#6D5DFB] focus:outline-none"
                  />
                </div>
                <Button type="submit" size="lg" className="h-12 px-6">
                  Explore Events
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </form>
            ) : (
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link to="/register">
                  <Button size="lg" className="h-12 px-6">
                    Get Started
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
                <Link to="/login">
                  <Button
                    variant="outline"
                    size="lg"
                    className="h-12 border-white/25 bg-white/10 px-6 text-white hover:bg-white/20"
                  >
                    Sign in to browse events
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {!isAuthenticated ? (
        /* Unauthenticated static overview — never calls protected /api/events* */
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#111827]">
                Curated categories on Eventora
              </h2>
              <p className="mt-1 text-sm text-[#64748B]">
                Sign in or create a free account to view live schedules, seat availability, and instant reservations.
              </p>
            </div>
            <Link to="/login">
              <Button variant="outline">Sign in to explore</Button>
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {EVENT_CATEGORIES.map((cat) => (
              <Link
                key={cat}
                to="/login"
                className="flex items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-[#6D5DFB]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#6D5DFB]/10 text-[#6D5DFB]">
                  <CategoryIcon category={cat} className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">{cat}</h3>
                  <p className="text-xs text-[#64748B]">Sign in to browse schedule</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <div id="discover" className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
          {/* Category Navigation */}
          <section aria-label="Event categories">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCategory('');
                  setPage(1);
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                  category === ''
                    ? 'border-[#6D5DFB] bg-[#6D5DFB] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#111827] hover:border-[#6D5DFB]'
                }`}
              >
                All Categories
              </button>

              {EVENT_CATEGORIES.map((cat) => {
                const active = category.toLowerCase() === cat.toLowerCase();
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(active ? '' : cat);
                      setPage(1);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#6D5DFB] bg-[#6D5DFB] text-white'
                        : 'border-[#E2E8F0] bg-white text-[#111827] hover:border-[#6D5DFB]'
                    }`}
                  >
                    <CategoryIcon category={cat} className="h-3.5 w-3.5" />
                    {cat}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Deterministic Featured Upcoming Events (shown when no filters are active) */}
          {!hasActiveFilters && featuredEvents.length > 0 && (
            <section aria-labelledby="featured-heading">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 id="featured-heading" className="text-xl font-bold tracking-tight text-[#111827]">
                    Next on the calendar
                  </h2>
                  <p className="mt-1 text-sm text-[#64748B]">
                    Earliest upcoming events with open seat availability.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {featuredEvents.map((evt) => (
                  <EventCard
                    key={`featured-${evt.id}`}
                    event={evt}
                    onQuickBook={(selected) => setQuickBookEvent(selected)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Advanced Search & Filter Workspace */}
          <section aria-labelledby="upcoming-heading" className="space-y-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 id="upcoming-heading" className="text-xl font-bold tracking-tight text-[#111827]">
                  Upcoming Events
                </h2>
                <p className="mt-0.5 text-sm text-[#64748B]">
                  {searchQuery.data
                    ? `Showing ${searchQuery.data.events.length} of ${searchQuery.data.pagination.total} matching events`
                    : 'Filter by venue, category, date range, or ticket price.'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setMobileFilterOpen(true)}
                  className="lg:hidden"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  Filters
                </Button>
                {hasActiveFilters && (
                  <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                    <X className="h-4 w-4" aria-hidden="true" />
                    Clear all filters
                  </Button>
                )}
              </div>
            </div>

            {/* Desktop Filters */}
            <div className="hidden rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs lg:block">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wider text-[#64748B] uppercase">
                <Filter className="h-3.5 w-3.5 text-[#6D5DFB]" aria-hidden="true" />
                Refine events
              </div>
              {renderFilterInputs()}
            </div>

            {/* Active Filter Badges */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-2">
                {debouncedName && <Badge tone="primary">Name: {debouncedName}</Badge>}
                {debouncedVenue && <Badge tone="primary">Venue: {debouncedVenue}</Badge>}
                {category && <Badge tone="primary">Category: {category}</Badge>}
                {startDate && <Badge tone="neutral">From: {startDate}</Badge>}
                {endDate && <Badge tone="neutral">To: {endDate}</Badge>}
                {minPrice !== '' && <Badge tone="neutral">Min: ₹{minPrice}</Badge>}
                {maxPrice !== '' && <Badge tone="neutral">Max: ₹{maxPrice}</Badge>}
              </div>
            )}

            {(hasInvalidDateRange || hasInvalidPriceRange) && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/10 px-4 py-3 text-sm font-medium text-[#DC2626]"
              >
                {hasInvalidDateRange
                  ? 'Start date cannot be after end date.'
                  : 'Minimum price cannot exceed maximum price.'}
              </div>
            )}

            {/* Results Grid */}
            {searchQuery.isLoading ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <EventCardSkeleton key={idx} />
                ))}
              </div>
            ) : searchQuery.isError ? (
              <ErrorState
                message={searchQuery.error.message}
                onRetry={() => void searchQuery.refetch()}
              />
            ) : searchQuery.data && searchQuery.data.events.length === 0 ? (
              <EmptyState
                title="No matching events found"
                description="Try adjusting your search keywords, price ceiling, or date window."
                action={
                  hasActiveFilters ? (
                    <Button variant="outline" onClick={clearAllFilters}>
                      Reset filters
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {searchQuery.data?.events.map((evt) => (
                    <EventCard
                      key={evt.id}
                      event={evt}
                      onQuickBook={(selected) => setQuickBookEvent(selected)}
                    />
                  ))}
                </div>

                {searchQuery.data && searchQuery.data.pagination.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <span className="text-sm font-medium text-[#64748B]">
                      Page {searchQuery.data.pagination.page} of{' '}
                      {searchQuery.data.pagination.totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= searchQuery.data.pagination.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}

      {/* Mobile Filter Drawer */}
      <Modal
        open={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title="Filter & Sort Events"
      >
        <div className="space-y-4">
          {renderFilterInputs()}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={clearAllFilters}>
              Clear all
            </Button>
            <Button size="sm" onClick={() => setMobileFilterOpen(false)}>
              Apply filters
            </Button>
          </div>
        </div>
      </Modal>

      <BookingConfirmModal
        event={quickBookEvent}
        open={Boolean(quickBookEvent)}
        onClose={() => setQuickBookEvent(null)}
        onViewTicket={(booking) => setTicketBooking(booking)}
      />

      <DigitalTicketModal booking={ticketBooking} onClose={() => setTicketBooking(null)} />
    </MainLayout>
  );
}
