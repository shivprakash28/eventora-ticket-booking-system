import { useQuery } from '@tanstack/react-query';
import {
  Armchair,
  CalendarCheck,
  CalendarRange,
  IndianRupee,
  Plus,
  Ticket,
  Users
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminApi } from '../../services/adminApi';
import { queryKeys } from '../../services/queryKeys';
import { formatINR } from '../../utils/format';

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
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Admin Overview</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Live operational metrics computed directly from PostgreSQL records.
          </p>
        </div>
        <Link to="/admin/events/new">
          <Button>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Event
          </Button>
        </Link>
      </div>

      {analyticsQuery.isLoading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200" />
          ))}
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
                icon: CalendarRange
              },
              {
                label: 'Upcoming Events',
                value: analytics.upcomingEvents,
                icon: CalendarCheck
              },
              {
                label: 'Confirmed Bookings',
                value: analytics.confirmedBookings,
                icon: Ticket
              },
              {
                label: 'Tickets Booked',
                value: analytics.ticketsBooked,
                icon: Users
              },
              {
                label: 'Available Seats',
                value: analytics.totalAvailableSeats,
                icon: Armchair
              },
              {
                label: 'Total Booking Value',
                value: formatINR(analytics.bookingValue),
                icon: IndianRupee
              }
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">{stat.label}</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6D5DFB]/10 text-[#6D5DFB]">
                    <stat.icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-bold text-[#111827]">{stat.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Booked vs Available & Category Distribution */}
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-[#111827]">Event Category Distribution</h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Active events grouped by category
              </p>

              <div className="mt-5 space-y-3.5">
                {analytics.categoryDistribution.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No active events yet.</p>
                ) : (
                  analytics.categoryDistribution.map((row) => {
                    const pct =
                      analytics.totalEvents > 0
                        ? Math.round((row.count / analytics.totalEvents) * 100)
                        : 0;
                    return (
                      <div key={row.category} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-[#111827]">{row.category}</span>
                          <span className="text-[#64748B]">
                            {row.count} {row.count === 1 ? 'event' : 'events'} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#6D5DFB]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-6 border-t border-[#E2E8F0] pt-4">
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-[#64748B]">Confirmed Tickets vs Available Seats</span>
                  <span className="font-semibold text-[#111827]">
                    {analytics.ticketsBooked} booked / {analytics.totalAvailableSeats} available
                  </span>
                </div>
                {analytics.ticketsBooked + analytics.totalAvailableSeats > 0 && (
                  <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="bg-[#6D5DFB]"
                      style={{
                        width: `${Math.round(
                          (analytics.ticketsBooked /
                            (analytics.ticketsBooked + analytics.totalAvailableSeats)) *
                            100
                        )}%`
                      }}
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Popular Events */}
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-[#111827]">
                Popular Events by Confirmed Tickets
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Ranked by confirmed ticket reservations
              </p>

              <div className="mt-5 space-y-3">
                {analytics.popularEvents.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No confirmed bookings recorded yet.</p>
                ) : (
                  analytics.popularEvents.map((item) => (
                    <div
                      key={item.eventId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#111827]">
                          {item.name}
                        </p>
                        <div className="mt-1 flex items-center gap-2">
                          <Badge tone="primary">{item.category}</Badge>
                          <span className="text-xs text-[#64748B]">
                            {item.ticketsBooked} tickets ({item.bookingsCount} bookings)
                          </span>
                        </div>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-[#111827]">
                        {formatINR(item.bookingValue)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
