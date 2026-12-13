import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  FileText,
  Image as ImageIcon,
  IndianRupee,
  MapPin,
  Users
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { EventImage } from '../../components/ui/EventImage';
import { Input } from '../../components/ui/Input';
import { useToast } from '../../context/ToastContext';
import { CategoryIcon } from '../../features/events/CategoryIcons';
import { AdminLayout } from '../../layouts/AdminLayout';
import { ApiClientError } from '../../services/apiClient';
import { eventsApi } from '../../services/eventsApi';
import { queryKeys } from '../../services/queryKeys';
import { EVENT_CATEGORIES } from '../../types/api';
import {
  formatEventDateTime,
  formatINR,
  localInputToUtcIso,
  toLocalDateTimeInputValue,
  toNumericPrice
} from '../../utils/format';

const eventFormSchema = z.object({
  eventCode: z.string().trim().min(2, 'Event code must be at least 2 characters').max(64),
  name: z.string().trim().min(2, 'Event name must be at least 2 characters').max(200),
  description: z.string().trim().max(4000),
  venue: z.string().trim().min(2, 'Venue must be at least 2 characters').max(255),
  category: z.string().trim().min(2, 'Category is required').max(80),
  dateTimeLocal: z
    .string()
    .min(1, 'Date and time is required')
    .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid date and time'),
  ticketPrice: z
    .number({ invalid_type_error: 'Ticket price is required' })
    .min(0, 'Ticket price cannot be negative')
    .max(1000000),
  totalSeats: z
    .number({ invalid_type_error: 'Total seats must be a whole number' })
    .int('Total seats must be a whole number')
    .min(1, 'Total seats must be at least 1')
    .max(1000000),
  imageUrl: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || v.startsWith('/images/') || /^https?:\/\/.+/.test(v),
      'Must be a valid http(s) URL or /images/ path'
    )
});

type EventFormValues = z.infer<typeof eventFormSchema>;

export function AdminEventFormPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const existingQuery = useQuery({
    queryKey: queryKeys.events.detail(id ?? ''),
    queryFn: () => eventsApi.getById(id!),
    enabled: isEditMode
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      eventCode: '',
      name: '',
      description: '',
      venue: '',
      category: 'Music',
      dateTimeLocal: '',
      ticketPrice: 499,
      totalSeats: 100,
      imageUrl: ''
    }
  });

  useEffect(() => {
    const evt = existingQuery.data?.event;
    if (evt) {
      reset({
        eventCode: evt.eventCode,
        name: evt.name,
        description: evt.description,
        venue: evt.venue,
        category: evt.category,
        dateTimeLocal: toLocalDateTimeInputValue(evt.dateTime),
        ticketPrice: toNumericPrice(evt.ticketPrice),
        totalSeats: evt.totalSeats,
        imageUrl: evt.imageUrl ?? ''
      });
    }
  }, [existingQuery.data, reset]);

  const previewValues = watch();

  const onSubmit = async (values: EventFormValues) => {
    setServerError(null);
    const payload = {
      eventCode: values.eventCode,
      name: values.name,
      description: values.description ?? '',
      venue: values.venue,
      category: values.category,
      dateTime: localInputToUtcIso(values.dateTimeLocal),
      ticketPrice: values.ticketPrice,
      totalSeats: values.totalSeats,
      imageUrl: values.imageUrl ? values.imageUrl : null
    };

    try {
      if (isEditMode && id) {
        await eventsApi.update(id, payload);
        showToast('Event updated successfully', 'success');
      } else {
        await eventsApi.create(payload);
        showToast('Event created successfully', 'success');
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.events() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.analytics() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
      navigate('/admin/events');
    } catch (err) {
      setServerError(
        err instanceof ApiClientError ? err.message : 'Unable to save event. Please try again.'
      );
    }
  };

  const previewDateIso =
    previewValues.dateTimeLocal && !Number.isNaN(new Date(previewValues.dateTimeLocal).getTime())
      ? new Date(previewValues.dateTimeLocal).toISOString()
      : null;

  const previewSeats = Number.isFinite(previewValues.totalSeats) ? previewValues.totalSeats : 100;
  const previewPrice = Number.isFinite(previewValues.ticketPrice) ? previewValues.ticketPrice : 0;

  return (
    <AdminLayout>
      <div className="mb-6">
        <Link
          to="/admin/events"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] transition-colors hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Event Management
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
          {isEditMode ? 'Edit Event' : 'Create New Event'}
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Configure event metadata, schedule, pricing, and artwork with a live discovery preview.
        </p>
      </div>

      {isEditMode && existingQuery.isLoading ? (
        <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
      ) : isEditMode && existingQuery.isError ? (
        <ErrorState
          message={existingQuery.error.message}
          onRetry={() => void existingQuery.refetch()}
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="min-w-0 space-y-6 lg:col-span-7 xl:col-span-8"
          >
            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/10 px-4 py-3 text-sm font-medium text-[#DC2626]"
              >
                {serverError}
              </div>
            )}

            {/* Section 1: Basic Information */}
            <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] pb-3.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6C5CE7]/10 text-[#6C5CE7]">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">Basic Information</h2>
                  <p className="text-xs text-[#64748B]">
                    Unique identifier, category classification, and public title
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Event code"
                  placeholder="EVT-BLR-017"
                  error={errors.eventCode?.message}
                  {...register('eventCode')}
                />
                <div className="space-y-1.5">
                  <label
                    htmlFor="category-select"
                    className="block text-sm font-medium text-[#111827]"
                  >
                    Category
                  </label>
                  <select
                    id="category-select"
                    className="h-[42px] w-full rounded-[11px] border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#111827] transition-all focus:border-[#6C5CE7] focus:ring-3 focus:ring-[#6C5CE7]/15 focus:outline-none"
                    {...register('category')}
                  >
                    {EVENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  {errors.category && (
                    <p className="text-xs font-medium text-[#DC2626]">{errors.category.message}</p>
                  )}
                </div>
              </div>

              <Input
                label="Event name"
                placeholder="Bengaluru Acoustics Night"
                error={errors.name?.message}
                {...register('name')}
              />

              <div className="space-y-1.5">
                <label
                  htmlFor="description-input"
                  className="block text-sm font-medium text-[#111827]"
                >
                  Description
                </label>
                <textarea
                  id="description-input"
                  rows={4}
                  placeholder="Describe the experience, schedule, and highlights..."
                  className="block w-full rounded-[11px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#111827] transition-all focus:border-[#6C5CE7] focus:ring-3 focus:ring-[#6C5CE7]/15 focus:outline-none"
                  {...register('description')}
                />
                {errors.description && (
                  <p className="text-xs font-medium text-[#DC2626]">
                    {errors.description.message}
                  </p>
                )}
              </div>
            </section>

            {/* Section 2: Event Schedule and Venue */}
            <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] pb-3.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600">
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">Event Schedule and Venue</h2>
                  <p className="text-xs text-[#64748B]">
                    Where and when attendees should arrive (stored in UTC)
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Venue"
                  placeholder="Indiranagar Loft, Bengaluru"
                  leftIcon={<MapPin className="h-4 w-4" aria-hidden="true" />}
                  error={errors.venue?.message}
                  {...register('venue')}
                />
                <Input
                  label="Date and time (local)"
                  type="datetime-local"
                  error={errors.dateTimeLocal?.message}
                  {...register('dateTimeLocal')}
                />
              </div>
            </section>

            {/* Section 3: Pricing and Capacity */}
            <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] pb-3.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                  <IndianRupee className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">Pricing and Capacity</h2>
                  <p className="text-xs text-[#64748B]">
                    Per-ticket INR price and total bookable seat allocation
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Ticket price (INR)"
                  type="number"
                  step="0.01"
                  min={0}
                  error={errors.ticketPrice?.message}
                  {...register('ticketPrice', { valueAsNumber: true })}
                />
                <Input
                  label="Total seats"
                  type="number"
                  step={1}
                  min={1}
                  leftIcon={<Users className="h-4 w-4" aria-hidden="true" />}
                  error={errors.totalSeats?.message}
                  {...register('totalSeats', { valueAsNumber: true })}
                />
              </div>
            </section>

            {/* Section 4: Event Artwork */}
            <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] pb-3.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600">
                  <ImageIcon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">Event Artwork</h2>
                  <p className="text-xs text-[#64748B]">
                    Optional cover photograph URL; falls back to category artwork automatically
                  </p>
                </div>
              </div>

              <Input
                label="Image URL (optional)"
                placeholder="https://images.unsplash.com/..."
                hint="Leave blank to use Eventora category artwork."
                error={errors.imageUrl?.message}
                {...register('imageUrl')}
              />
            </section>

            <div className="flex flex-wrap justify-end gap-3 pt-1">
              <Link to="/admin/events">
                <Button type="button" variant="outline" size="lg">
                  Cancel
                </Button>
              </Link>
              <Button
                type="submit"
                size="lg"
                isLoading={isSubmitting}
                className="bg-[#6C5CE7] hover:bg-[#5A4AD1]"
              >
                {isEditMode ? 'Save Changes' : 'Create Event'}
              </Button>
            </div>
          </form>

          {/* Live Event Card Preview */}
          <aside className="min-w-0 lg:col-span-5 xl:col-span-4 lg:sticky lg:top-6">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-bold tracking-wider text-[#64748B] uppercase">
                  Live Card Preview
                </span>
                <Badge tone="neutral">Discovery View</Badge>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
                <div className="relative aspect-[16/10] overflow-hidden bg-[#0F172A]">
                  <EventImage
                    src={previewValues.imageUrl || null}
                    category={previewValues.category || 'Music'}
                    alt={previewValues.name || 'Event preview'}
                    className="h-full w-full"
                  />
                  <div className="absolute top-3 left-3">
                    <Badge tone="primary" className="bg-white/95 backdrop-blur-xs">
                      <CategoryIcon category={previewValues.category || 'Music'} />
                      {previewValues.category || 'Music'}
                    </Badge>
                  </div>
                </div>

                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-[#64748B]">
                      {previewValues.eventCode || 'EVT-CODE-001'}
                    </span>
                    <Badge tone="success">Available</Badge>
                  </div>

                  <h3 className="mt-2 line-clamp-2 text-base font-bold text-[#0F172A]">
                    {previewValues.name || 'Your Event Title'}
                  </h3>

                  <div className="mt-3 space-y-1.5 text-xs text-[#64748B]">
                    <p className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-[#6C5CE7]" aria-hidden="true" />
                      <span>
                        {previewDateIso ? formatEventDateTime(previewDateIso) : 'Select date & time'}
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#6C5CE7]" aria-hidden="true" />
                      <span className="truncate">
                        {previewValues.venue || 'Event venue location'}
                      </span>
                    </p>
                  </div>

                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 font-medium text-[#64748B]">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {previewSeats} / {previewSeats} seats left
                      </span>
                      <span className="font-semibold text-[#0F172A]">100%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full w-full rounded-full bg-[#16A34A]" />
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
                    <div>
                      <span className="block text-[11px] font-medium text-[#64748B]">
                        Per ticket
                      </span>
                      <span className="text-lg font-bold text-[#0F172A]">
                        {formatINR(previewPrice)}
                      </span>
                    </div>
                    <Button size="sm" type="button" className="pointer-events-none bg-[#6C5CE7]">
                      Book Now
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </AdminLayout>
  );
}
