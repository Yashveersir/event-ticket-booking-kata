import type Database from 'better-sqlite3';
import { AppError } from '../errors.js';
import type { BookingRecord, BookingStatus } from '../types.js';

export interface BookingWithEvent extends BookingRecord {
  eventCode: string;
  eventName: string;
  venue: string;
  category: string;
  eventDateTime: string;
  ticketPrice: number;
}

export interface IBookingRepository {
  bookTicketsAtomically(
    userId: number,
    eventId: number,
    tickets: number,
    nowIso: string
  ): BookingRecord;
  findByUserId(userId: number): BookingWithEvent[];
  cancelBookingAtomically(
    bookingId: number,
    userId: number,
    nowIso: string
  ): BookingRecord;
}

interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
}

interface BookingWithEventRow extends BookingRow {
  event_code: string;
  event_name: string;
  venue: string;
  category: string;
  event_date_time: string;
  ticket_price: number;
}

function mapBookingRow(row: BookingRow): BookingRecord {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    totalPrice: row.total_price,
    bookedAt: row.booked_at,
    status: row.status
  };
}

export class SqliteBookingRepository implements IBookingRepository {
  constructor(private readonly db: Database.Database) {}

  bookTicketsAtomically(
    userId: number,
    eventId: number,
    tickets: number,
    nowIso: string
  ): BookingRecord {
    const runBooking = this.db.transaction(() => {
      const event = this.db
        .prepare('SELECT id, date_time, ticket_price, seats_available FROM events WHERE id = ?')
        .get(eventId) as
        | { id: number; date_time: string; ticket_price: number; seats_available: number }
        | undefined;

      if (!event) {
        throw new AppError(404, 'Event not found');
      }
      if (event.date_time <= nowIso) {
        throw new AppError(400, 'Cannot book tickets for a past or already started event');
      }
      if (tickets > event.seats_available) {
        throw new AppError(400, `Only ${event.seats_available} seats available`);
      }

      // Guard seat count inside UPDATE to prevent overselling under concurrent transactions.
      const updated = this.db
        .prepare(
          `UPDATE events
           SET seats_available = seats_available - ?, updated_at = ?
           WHERE id = ? AND seats_available >= ?`
        )
        .run(tickets, nowIso, eventId, tickets);

      if (updated.changes === 0) {
        throw new AppError(400, 'Insufficient seats available');
      }

      const totalPrice = Number((event.ticket_price * tickets).toFixed(2));
      const inserted = this.db
        .prepare(
          `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status)
           VALUES (?, ?, ?, ?, ?, 'confirmed')`
        )
        .run(userId, eventId, tickets, totalPrice, nowIso);

      const row = this.db
        .prepare(
          'SELECT id, user_id, event_id, tickets, total_price, booked_at, status FROM bookings WHERE id = ?'
        )
        .get(Number(inserted.lastInsertRowid)) as BookingRow;

      return mapBookingRow(row);
    });

    return runBooking();
  }

  findByUserId(userId: number): BookingWithEvent[] {
    const rows = this.db
      .prepare(
        `SELECT
           b.id, b.user_id, b.event_id, b.tickets, b.total_price, b.booked_at, b.status,
           e.event_code, e.name AS event_name, e.venue, e.category,
           e.date_time AS event_date_time, e.ticket_price
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC, b.id DESC`
      )
      .all(userId) as BookingWithEventRow[];

    return rows.map((row) => ({
      ...mapBookingRow(row),
      eventCode: row.event_code,
      eventName: row.event_name,
      venue: row.venue,
      category: row.category,
      eventDateTime: row.event_date_time,
      ticketPrice: row.ticket_price
    }));
  }

  cancelBookingAtomically(
    bookingId: number,
    userId: number,
    nowIso: string
  ): BookingRecord {
    const runCancel = this.db.transaction(() => {
      const row = this.db
        .prepare(
          `SELECT b.id, b.user_id, b.event_id, b.tickets, b.total_price, b.booked_at, b.status,
                  e.date_time AS event_date_time
           FROM bookings b
           INNER JOIN events e ON e.id = b.event_id
           WHERE b.id = ?`
        )
        .get(bookingId) as (BookingRow & { event_date_time: string }) | undefined;

      if (!row) {
        throw new AppError(404, 'Booking not found');
      }
      if (row.user_id !== userId) {
        throw new AppError(403, 'You can only cancel your own bookings');
      }
      if (row.status === 'cancelled') {
        throw new AppError(409, 'Booking is already cancelled');
      }
      if (row.event_date_time <= nowIso) {
        throw new AppError(400, 'Cannot cancel a booking after the event has started');
      }

      const cancelResult = this.db
        .prepare(`UPDATE bookings SET status = 'cancelled' WHERE id = ? AND status = 'confirmed'`)
        .run(bookingId);

      if (cancelResult.changes === 0) {
        throw new AppError(409, 'Booking is already cancelled');
      }

      this.db
        .prepare('UPDATE events SET seats_available = seats_available + ?, updated_at = ? WHERE id = ?')
        .run(row.tickets, nowIso, row.event_id);

      const updated = this.db
        .prepare(
          'SELECT id, user_id, event_id, tickets, total_price, booked_at, status FROM bookings WHERE id = ?'
        )
        .get(bookingId) as BookingRow;

      return mapBookingRow(updated);
    });

    return runCancel();
  }
}
