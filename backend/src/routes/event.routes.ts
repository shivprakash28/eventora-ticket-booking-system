import { Role } from '@prisma/client';
import { Router } from 'express';
import { bookTicketsController } from '../controllers/booking.controller';
import {
  addSeatsController,
  createEventController,
  deleteEventController,
  getEventByIdController,
  listEventsController,
  searchEventsController,
  updateEventController
} from '../controllers/event.controller';
import { authenticate, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { bookTicketsSchema } from '../validators/booking.validator';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventSchema
} from '../validators/event.validator';

export const eventRouter = Router();

eventRouter.use(authenticate);

// Registered before /:id so "/search" is never treated as an :id parameter.
eventRouter.get('/search', validate(searchEventsQuerySchema, 'query'), searchEventsController);
eventRouter.get('/', listEventsController);
eventRouter.get('/:id', validate(eventIdParamSchema, 'params'), getEventByIdController);

eventRouter.post(
  '/',
  requireRole(Role.ADMIN),
  validate(createEventSchema),
  createEventController
);

eventRouter.put(
  '/:id',
  requireRole(Role.ADMIN),
  validate(eventIdParamSchema, 'params'),
  validate(updateEventSchema),
  updateEventController
);

eventRouter.delete(
  '/:id',
  requireRole(Role.ADMIN),
  validate(eventIdParamSchema, 'params'),
  deleteEventController
);

eventRouter.post(
  '/:id/book',
  validate(eventIdParamSchema, 'params'),
  validate(bookTicketsSchema),
  bookTicketsController
);

eventRouter.post(
  '/:id/add-seats',
  requireRole(Role.ADMIN),
  validate(eventIdParamSchema, 'params'),
  validate(addSeatsSchema),
  addSeatsController
);
