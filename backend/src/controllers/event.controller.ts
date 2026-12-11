import { Request, Response } from 'express';
import { eventService } from '../services/event.service';
import { asyncHandler } from '../utils/asyncHandler';
import {
  AddSeatsInput,
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput
} from '../validators/event.validator';

export const listEventsController = asyncHandler(async (_req: Request, res: Response) => {
  const events = await eventService.listUpcomingEvents();
  res.status(200).json({ events });
});

export const searchEventsController = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as SearchEventsQuery;
  const result = await eventService.searchEvents(query);
  res.status(200).json(result);
});

export const getEventByIdController = asyncHandler(async (req: Request, res: Response) => {
  const event = await eventService.getEventById(req.params.id);
  res.status(200).json({ event });
});

export const createEventController = asyncHandler(async (req: Request, res: Response) => {
  const event = await eventService.createEvent(req.body as CreateEventInput);
  res.status(201).json({ event });
});

export const updateEventController = asyncHandler(async (req: Request, res: Response) => {
  const event = await eventService.updateEvent(req.params.id, req.body as UpdateEventInput);
  res.status(200).json({ event });
});

export const deleteEventController = asyncHandler(async (req: Request, res: Response) => {
  const result = await eventService.deleteEvent(req.params.id);
  res.status(200).json(result);
});

export const addSeatsController = asyncHandler(async (req: Request, res: Response) => {
  const { seats } = req.body as AddSeatsInput;
  const event = await eventService.addSeats(req.params.id, seats);
  res.status(200).json({ event });
});
