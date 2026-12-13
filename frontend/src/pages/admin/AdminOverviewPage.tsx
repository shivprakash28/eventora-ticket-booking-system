import { useQuery } from '@tanstack/react-query';
import {
  Armchair,
  BarChart3,
  CalendarCheck,
  CalendarRange,
  IndianRupee,
  PieChart as PieChartIcon,
  Plus,
  Ticket,
  Users
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminApi } from '../../services/adminApi';
import { queryKeys } from '../../services/queryKeys';
import { AdminAnalyticsDto } from '../../types/api';
import { formatINR } from '../../utils/format';

const DONUT_COLORS = [
  '#6C5CE7',
  '#4F46E5',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6'
];

function CategoryDonutChart({
  data,
  totalEvents
}: {
  data: AdminAnalyticsDto['categoryDistribution'];
  totalEvents: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0 || totalEvents === 0) {
    return (
      <EmptyState
        title="No category data yet"
        description="Create active events to visualize category distribution."
        icon={<PieChartIcon className="h-5 w-5" aria-hidden="true" />}
      />
    );
  }

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  let cumulativeFraction = 0;

  const segments = data.map((item, idx) => {
    const fraction = item.count / totalEvents;
    const strokeLength = Math.max(0, fraction * circumference - 3);
    const dashOffset = -(cumulativeFraction * circumference);
    cumulativeFraction += fraction;
    return {
      ...item,
      idx,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
      pct: Math.round(fraction * 100),
      strokeLength,
      dashOffset
    };
  });

  const activeSeg = hoveredIdx !== null ? segments[hoveredIdx] : null;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <div className="relative flex shrink-0 items-center justify-center">
        <svg viewBox="0 0 180 180" className="h-44 w-44 -rotate-90" role="img" aria-label="Event category distribution donut chart">
          <circle
            cx="90"
            cy="90"
            r={radius}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth="22"
          />
          {segments.map((seg) => (
            <circle
              key={seg.category}
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={hoveredIdx === seg.idx ? 26 : 22}
              strokeDasharray={`${seg.strokeLength} ${circumference}`}
              strokeDashoffset={seg.dashOffset}
              strokeLinecap="round"
              tabIndex={0}
              aria-label={`${seg.category}: ${seg.count} events (${seg.pct}%)`}
              onMouseEnter={() => setHoveredIdx(seg.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(seg.idx)}
              onBlur={() => setHoveredIdx(null)}
              className="cursor-pointer transition-all duration-150 focus:outline-none"
            />
          ))}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold tabular-nums text-[#0F172A]">
            {activeSeg ? activeSeg.count : totalEvents}
          </span>
          <span className="max-w-24 truncate text-[11px] font-medium text-[#64748B]">
            {activeSeg ? `${activeSeg.category} (${activeSeg.pct}%)` : 'Active events'}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2">
        {segments.map((seg) => {
          const isHighlighted = hoveredIdx === seg.idx;
          return (
            <button
              key={seg.category}
              type="button"
              onMouseEnter={() => setHoveredIdx(seg.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(seg.idx)}
              onBlur={() => setHoveredIdx(null)}
              className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                isHighlighted ? 'bg-slate-100' : 'hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2.5 font-medium text-[#111827]">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: seg.color }}
                />
                {seg.category}
              </span>
              <span className="tabular-nums text-[#64748B]">
                <strong className="font-semibold text-[#111827]">{seg.count}</strong> ({seg.pct}%)
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PopularEventsChart({
  events
}: {
  events: AdminAnalyticsDto['popularEvents'];
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (events.length === 0) {
    return (
      <EmptyState
        title="No confirmed bookings yet"
        description="Confirmed ticket reservations will appear here ranked by demand."
        icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
      />
    );
  }

  const maxTickets = Math.max(...events.map((e) => e.ticketsBooked), 1);

  return (
    <div className="space-y-3.5">
      {events.map((item, idx) => {
        const widthPct = Math.max(8, Math.round((item.ticketsBooked / maxTickets) * 100));
        const isHovered = hoveredId === item.eventId;

        return (
          <div
            key={item.eventId}
            tabIndex={0}
            onMouseEnter={() => setHoveredId(item.eventId)}
            onMouseLeave={() => setHoveredId(null)}
            onFocus={() => setHoveredId(item.eventId)}
            onBlur={() => setHoveredId(null)}
            className="group relative rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-3.5 transition-all hover:border-[#6C5CE7]/40 hover:bg-white hover:shadow-xs focus:outline-none"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#6C5CE7]/12 text-[11px] font-bold text-[#6C5CE7]">
                    {idx + 1}
                  </span>
                  <p className="truncate text-sm font-semibold text-[#111827]">{item.name}</p>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-7">
                  <Badge tone="primary">{item.category}</Badge>
                  <span className="text-xs text-[#64748B]">
                    {item.bookingsCount} {item.bookingsCount === 1 ? 'booking' : 'bookings'}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <p className="text-sm font-bold tabular-nums text-[#0F172A]">
                  {formatINR(item.bookingValue)}
                </p>
                <p className="text-xs font-medium text-[#6C5CE7]">
                  {item.ticketsBooked} {item.ticketsBooked === 1 ? 'ticket' : 'tickets'}
                </p>
              </div>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#6C5CE7] to-indigo-500 transition-all duration-300"
                style={{ width: `${widthPct}%` }}
              />
            </div>

            {isHovered && (
              <div
                role="tooltip"
                className="absolute right-3 -top-9 z-10 rounded-lg bg-[#0F172A] px-2.5 py-1 text-[11px] font-medium text-white shadow-md"
              >
                {item.ticketsBooked} confirmed tickets &middot; {formatINR(item.bookingValue)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function AdminOverviewPage() {
  const analyticsQuery = useQuery({
    queryKey: queryKeys.admin.analytics(),
    queryFn: () => adminApi.getAnalytics()
  });

  const analytics = analyticsQuery.data?.analytics;

  return (
    <AdminLayout>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            Admin Overview
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Real-time operational metrics aggregated directly from PostgreSQL.
          </p>
        </div>
        <Link to="/admin/events/new">
          <Button className="bg-[#6C5CE7] hover:bg-[#5A4AD1]">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Event
          </Button>
        </Link>
      </div>

      {analyticsQuery.isLoading ? (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />
          </div>
        </div>
      ) : analyticsQuery.isError || !analytics ? (
        <div className="mt-6">
          <ErrorState
            message={analyticsQuery.error?.message || 'Unable to load analytics'}
            onRetry={() => void analyticsQuery.refetch()}
          />
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                label: 'Total Events',
                value: analytics.totalEvents,
                helper: 'Active catalog events',
                icon: CalendarRange,
                iconBg: 'bg-[#6C5CE7]/12 text-[#6C5CE7]',
                borderAccent: 'hover:border-[#6C5CE7]/35'
              },
              {
                label: 'Upcoming Events',
                value: analytics.upcomingEvents,
                helper: 'Scheduled for future dates',
                icon: CalendarCheck,
                iconBg: 'bg-indigo-500/12 text-indigo-600',
                borderAccent: 'hover:border-indigo-300'
              },
              {
                label: 'Confirmed Bookings',
                value: analytics.confirmedBookings,
                helper: 'Active reservations',
                icon: Ticket,
                iconBg: 'bg-emerald-500/12 text-emerald-600',
                borderAccent: 'hover:border-emerald-300'
              },
              {
                label: 'Tickets Booked',
                value: analytics.ticketsBooked,
                helper: 'Confirmed seats reserved',
                icon: Users,
                iconBg: 'bg-sky-500/12 text-sky-600',
                borderAccent: 'hover:border-sky-300'
              },
              {
                label: 'Available Seats',
                value: analytics.totalAvailableSeats,
                helper: 'Remaining inventory',
                icon: Armchair,
                iconBg: 'bg-amber-500/12 text-amber-600',
                borderAccent: 'hover:border-amber-300'
              },
              {
                label: 'Total Booking Value',
                value: formatINR(analytics.bookingValue),
                helper: 'Confirmed reservation total',
                icon: IndianRupee,
                iconBg: 'bg-[#6C5CE7]/15 text-[#5A4AD1]',
                borderAccent: 'hover:border-[#6C5CE7]/40'
              }
            ].map((stat) => (
              <div
                key={stat.label}
                className={`rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition-all hover:shadow-md ${stat.borderAccent}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold tracking-wide text-[#64748B] uppercase">
                      {stat.label}
                    </span>
                    <p className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums text-[#0F172A] sm:text-3xl">
                      {stat.value}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">{stat.helper}</p>
                  </div>
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.iconBg}`}
                  >
                    <stat.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Category Donut Chart */}
            <section className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Event Category Distribution
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Hover or focus a segment to inspect category share
                </p>

                <div className="mt-6">
                  <CategoryDonutChart
                    data={analytics.categoryDistribution}
                    totalEvents={analytics.totalEvents}
                  />
                </div>
              </div>

              <div className="mt-6 border-t border-[#E2E8F0] pt-4">
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-[#64748B]">Seat Inventory Utilization</span>
                  <span className="font-semibold tabular-nums text-[#0F172A]">
                    {analytics.ticketsBooked} booked / {analytics.totalAvailableSeats} available
                  </span>
                </div>
                {analytics.ticketsBooked + analytics.totalAvailableSeats > 0 && (
                  <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="rounded-full bg-gradient-to-r from-[#6C5CE7] to-indigo-500"
                      style={{
                        width: `${Math.max(
                          2,
                          Math.round(
                            (analytics.ticketsBooked /
                              (analytics.ticketsBooked + analytics.totalAvailableSeats)) *
                              100
                          )
                        )}%`
                      }}
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Popular Events Horizontal Bar Chart */}
            <section className="min-w-0 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Popular Events by Confirmed Tickets
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Top events ranked by confirmed seat count and booking value
                  </p>
                </div>
                <Link
                  to="/admin/events"
                  className="text-xs font-semibold text-[#6C5CE7] hover:underline"
                >
                  Manage all &rarr;
                </Link>
              </div>

              <PopularEventsChart events={analytics.popularEvents} />
            </section>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
