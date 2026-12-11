import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { useToast } from '../../context/ToastContext';
import { AdminLayout } from '../../layouts/AdminLayout';
import { ApiClientError } from '../../services/apiClient';
import { eventsApi } from '../../services/eventsApi';
import { queryKeys } from '../../services/queryKeys';
import { EVENT_CATEGORIES } from '../../types/api';
import {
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

  return (
    <AdminLayout>
      <div className="mb-6">
        <Link
          to="/admin/events"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#111827]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Event Management
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#111827]">
          {isEditMode ? 'Edit Event' : 'Create New Event'}
        </h1>
      </div>

      {isEditMode && existingQuery.isLoading ? (
        <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
      ) : isEditMode && existingQuery.isError ? (
        <ErrorState
          message={existingQuery.error.message}
          onRetry={() => void existingQuery.refetch()}
        />
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="max-w-3xl space-y-5 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs sm:p-8"
        >
          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/10 px-4 py-3 text-sm font-medium text-[#DC2626]"
            >
              {serverError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Event code"
              placeholder="EVT-BLR-017"
              error={errors.eventCode?.message}
              {...register('eventCode')}
            />
            <div className="space-y-1.5">
              <label htmlFor="category-select" className="block text-sm font-medium text-[#111827]">
                Category
              </label>
              <select
                id="category-select"
                className="h-[42px] w-full rounded-[11px] border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#111827] focus:border-[#6D5DFB] focus:outline-none"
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
            <label htmlFor="description-input" className="block text-sm font-medium text-[#111827]">
              Description
            </label>
            <textarea
              id="description-input"
              rows={4}
              placeholder="Describe the experience, schedule, and highlights..."
              className="block w-full rounded-[11px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#6D5DFB] focus:outline-none"
              {...register('description')}
            />
            {errors.description && (
              <p className="text-xs font-medium text-[#DC2626]">{errors.description.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Venue"
              placeholder="Indiranagar Loft, Bengaluru"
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
              error={errors.totalSeats?.message}
              {...register('totalSeats', { valueAsNumber: true })}
            />
          </div>

          <Input
            label="Image URL (optional)"
            placeholder="https://images.unsplash.com/..."
            hint="Leave blank to use Eventora category artwork."
            error={errors.imageUrl?.message}
            {...register('imageUrl')}
          />

          <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4">
            <Link to="/admin/events">
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </Link>
            <Button type="submit" isLoading={isSubmitting}>
              {isEditMode ? 'Save Changes' : 'Create Event'}
            </Button>
          </div>
        </form>
      )}
    </AdminLayout>
  );
}
