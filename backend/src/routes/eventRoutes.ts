import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../errors.js';
import { requireAdmin, type AuthenticatedRequest } from '../middleware/authMiddleware.js';
import type { BookingService } from '../services/bookingService.js';
import type { EventService } from '../services/eventService.js';

const isoDateString = z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
  message: 'Invalid date/time format'
});

const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required').max(40),
  name: z.string().trim().min(1, 'Name is required').max(150),
  venue: z.string().trim().min(1, 'Venue is required').max(150),
  category: z.string().trim().min(1, 'Category is required').max(60),
  dateTime: isoDateString,
  ticketPrice: z.number().min(0, 'Ticket price must be non-negative'),
  seatsAvailable: z.number().int().min(0, 'Seats available must be a non-negative integer')
});

const updateEventSchema = createEventSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: 'At least one field must be provided for update' }
);

const optionalNonNegativeNumber = z.preprocess(
  (v) => (v === '' || v === undefined ? undefined : v),
  z.coerce.number().min(0).optional()
);

const searchQuerySchema = z.object({
  name: z.string().trim().min(1).optional(),
  venue: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  startDate: isoDateString.optional(),
  endDate: isoDateString.optional(),
  minPrice: optionalNonNegativeNumber,
  maxPrice: optionalNonNegativeNumber,
  includePast: z.enum(['true', 'false']).optional()
});

const bookSchema = z.object({
  tickets: z.number()
});

const addSeatsSchema = z.object({
  seats: z.number()
});

export function parsePositiveId(rawId: string): number {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'Invalid ID parameter');
  }
  return id;
}

export function createEventRouter(
  eventService: EventService,
  bookingService: BookingService
): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const events = eventService.listUpcomingEvents();
    res.json({ events });
  });

  // Must be registered before /:id routes so 'search' is not parsed as an ID.
  router.get('/search', (req, res, next) => {
    try {
      const q = searchQuerySchema.parse(req.query);
      const events = eventService.searchEvents({
        name: q.name,
        venue: q.venue,
        category: q.category,
        startDate: q.startDate,
        endDate: q.endDate,
        minPrice: q.minPrice,
        maxPrice: q.maxPrice,
        includePast: q.includePast === 'true'
      });
      res.json({ events });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requireAdmin, (req, res, next) => {
    try {
      const payload = createEventSchema.parse(req.body);
      const event = eventService.createEvent(payload);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', requireAdmin, (req, res, next) => {
    try {
      const id = parsePositiveId(String(req.params.id));
      const payload = updateEventSchema.parse(req.body);
      const event = eventService.updateEvent(id, payload);
      res.json({ event });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', requireAdmin, (req, res, next) => {
    try {
      const id = parsePositiveId(String(req.params.id));
      eventService.deleteEvent(id);
      res.json({ message: 'Event deleted' });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/book', (req: AuthenticatedRequest, res, next) => {
    try {
      const eventId = parsePositiveId(String(req.params.id));
      const { tickets } = bookSchema.parse(req.body);
      const booking = bookingService.bookTickets(req.user!.userId, eventId, tickets);
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/add-seats', requireAdmin, (req, res, next) => {
    try {
      const eventId = parsePositiveId(String(req.params.id));
      const { seats } = addSeatsSchema.parse(req.body);
      const event = eventService.addSeats(eventId, seats);
      res.json({ event });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
