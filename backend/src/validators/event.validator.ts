import { z } from 'zod';

const isoDateTimeSchema = z
  .string({ required_error: 'Event date and time is required' })
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid date and time format'
  })
  .transform((val) => new Date(val));

const optionalQueryDateSchema = z
  .string()
  .optional()
  .refine((val) => val === undefined || !Number.isNaN(Date.parse(val)), {
    message: 'Invalid date parameter'
  })
  .transform((val) => (val !== undefined ? new Date(val) : undefined));

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID')
});

export const createEventSchema = z.object({
  eventCode: z
    .string({ required_error: 'Event code is required' })
    .trim()
    .min(2, 'Event code must be at least 2 characters')
    .max(64, 'Event code must not exceed 64 characters'),
  name: z
    .string({ required_error: 'Event name is required' })
    .trim()
    .min(2, 'Event name must be at least 2 characters')
    .max(200, 'Event name must not exceed 200 characters'),
  description: z
    .string()
    .trim()
    .max(4000, 'Description must not exceed 4000 characters')
    .optional()
    .default(''),
  venue: z
    .string({ required_error: 'Venue is required' })
    .trim()
    .min(2, 'Venue must be at least 2 characters')
    .max(255, 'Venue must not exceed 255 characters'),
  category: z
    .string({ required_error: 'Category is required' })
    .trim()
    .min(2, 'Category must be at least 2 characters')
    .max(80, 'Category must not exceed 80 characters'),
  dateTime: isoDateTimeSchema,
  ticketPrice: z
    .number({
      required_error: 'Ticket price is required',
      invalid_type_error: 'Ticket price must be a number'
    })
    .finite('Ticket price must be finite')
    .min(0, 'Ticket price cannot be negative')
    .max(1000000, 'Ticket price is too large'),
  totalSeats: z
    .number({
      required_error: 'Total seats is required',
      invalid_type_error: 'Total seats must be a whole number'
    })
    .int('Total seats must be a whole number')
    .min(1, 'Total seats must be at least 1')
    .max(1000000, 'Total seats is too large'),
  imageUrl: z
    .string()
    .trim()
    .refine(
      (val) => val.startsWith('/images/') || /^https?:\/\/.+/.test(val),
      'Image URL must be a valid http(s) URL or /images/ path'
    )
    .optional()
    .nullable()
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update'
  });

export const addSeatsSchema = z.object({
  seats: z
    .number({
      required_error: 'Seats count is required',
      invalid_type_error: 'Seats must be a positive whole number'
    })
    .int('Seats must be a whole number')
    .min(1, 'Seats to add must be at least 1')
    .max(100000, 'Seats to add cannot exceed 100000 at once')
});

export const searchEventsQuerySchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    venue: z.string().trim().min(1).max(255).optional(),
    category: z.string().trim().min(1).max(80).optional(),
    startDate: optionalQueryDateSchema,
    endDate: optionalQueryDateSchema,
    minPrice: z.coerce.number().finite().min(0).optional(),
    maxPrice: z.coerce.number().finite().min(0).optional(),
    includePast: z.enum(['true', 'false']).optional(),
    sortBy: z.enum(['dateTime', 'ticketPrice', 'name']).default('dateTime'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50)
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate cannot be after endDate'
      });
    }
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot exceed maxPrice'
      });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
