import { z } from 'zod';

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('Invalid booking ID')
});

export const bookTicketsSchema = z.object({
  tickets: z
    .number({
      required_error: 'Ticket quantity is required',
      invalid_type_error: 'Tickets must be a positive whole number'
    })
    .int('Tickets must be a whole number')
    .min(1, 'Tickets must be at least 1')
    .max(1000, 'Cannot book more than 1000 tickets in a single request')
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
