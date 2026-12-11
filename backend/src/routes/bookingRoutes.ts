import { Router } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import type { BookingService } from '../services/bookingService.js';
import { parsePositiveId } from './eventRoutes.js';

export function createBookingRouter(bookingService: BookingService): Router {
  const router = Router();

  router.get('/me', (req: AuthenticatedRequest, res) => {
    const bookings = bookingService.getUserBookings(req.user!.userId);
    res.json({ bookings });
  });

  router.post('/:id/cancel', (req: AuthenticatedRequest, res, next) => {
    try {
      const bookingId = parsePositiveId(String(req.params.id));
      const booking = bookingService.cancelBooking(bookingId, req.user!.userId);
      res.json({ booking });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
