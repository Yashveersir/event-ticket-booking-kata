import { AppError } from '../errors.js';
import type {
  BookingWithEvent,
  IBookingRepository
} from '../repositories/bookingRepository.js';
import type { BookingRecord } from '../types.js';

export class BookingService {
  constructor(private readonly bookings: IBookingRepository) {}

  bookTickets(userId: number, eventId: number, tickets: number): BookingRecord {
    if (!Number.isInteger(tickets) || tickets < 1) {
      throw new AppError(400, 'Number of tickets must be a whole number of at least 1');
    }

    return this.bookings.bookTicketsAtomically(
      userId,
      eventId,
      tickets,
      new Date().toISOString()
    );
  }

  getUserBookings(userId: number): BookingWithEvent[] {
    return this.bookings.findByUserId(userId);
  }

  cancelBooking(bookingId: number, userId: number): BookingRecord {
    return this.bookings.cancelBookingAtomically(
      bookingId,
      userId,
      new Date().toISOString()
    );
  }
}
