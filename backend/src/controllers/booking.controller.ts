import { Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { bookingService } from '../services/booking.service';
import { asyncHandler } from '../utils/asyncHandler';
import { BookTicketsInput } from '../validators/booking.validator';

export const bookTicketsController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
  }
  const { tickets } = req.body as BookTicketsInput;
  const booking = await bookingService.bookTickets(req.user.userId, req.params.id, tickets);
  res.status(201).json({ booking });
});

export const myBookingsController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
  }
  const bookings = await bookingService.listUserBookings(req.user.userId);
  res.status(200).json({ bookings });
});

export const cancelBookingController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
  }
  const booking = await bookingService.cancelBooking(req.user.userId, req.params.id);
  res.status(200).json({ booking });
});
