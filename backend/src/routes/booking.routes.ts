import { Router } from 'express';
import { cancelBookingController, myBookingsController } from '../controllers/booking.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { bookingIdParamSchema } from '../validators/booking.validator';

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.get('/me', myBookingsController);
bookingRouter.post('/:id/cancel', validate(bookingIdParamSchema, 'params'), cancelBookingController);
