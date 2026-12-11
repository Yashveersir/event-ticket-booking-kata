import type Database from 'better-sqlite3';
import type { EventRecord } from '../types.js';

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export type UpdateEventInput = Partial<CreateEventInput>;

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
}

export interface IEventRepository {
  create(input: CreateEventInput): EventRecord;
  findById(id: number): EventRecord | undefined;
  findByCode(eventCode: string): EventRecord | undefined;
  findUpcoming(nowIso: string): EventRecord[];
  search(filters: EventSearchFilters, nowIso: string): EventRecord[];
  update(id: number, input: UpdateEventInput): EventRecord | undefined;
  delete(id: number): boolean;
  addSeats(id: number, seats: number): EventRecord | undefined;
}

interface EventRow {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

export function mapEventRow(row: EventRow): EventRecord {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: row.date_time,
    ticketPrice: row.ticket_price,
    seatsAvailable: row.seats_available,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function escapeLike(value: string): string {
  return value.toLowerCase().replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

const EVENT_COLUMNS = `
  id, event_code, name, venue, category, date_time,
  ticket_price, seats_available, created_at, updated_at
`;

export class SqliteEventRepository implements IEventRepository {
  constructor(private readonly db: Database.Database) {}

  create(input: CreateEventInput): EventRecord {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `INSERT INTO events (
          event_code, name, venue, category, date_time,
          ticket_price, seats_available, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.eventCode,
        input.name,
        input.venue,
        input.category,
        input.dateTime,
        input.ticketPrice,
        input.seatsAvailable,
        now,
        now
      );

    return this.findById(Number(result.lastInsertRowid))!;
  }

  findById(id: number): EventRecord | undefined {
    const row = this.db
      .prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = ?`)
      .get(id) as EventRow | undefined;
    return row ? mapEventRow(row) : undefined;
  }

  findByCode(eventCode: string): EventRecord | undefined {
    const row = this.db
      .prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE event_code = ?`)
      .get(eventCode) as EventRow | undefined;
    return row ? mapEventRow(row) : undefined;
  }

  findUpcoming(nowIso: string): EventRecord[] {
    const rows = this.db
      .prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE date_time > ? ORDER BY date_time ASC`)
      .all(nowIso) as EventRow[];
    return rows.map(mapEventRow);
  }

  search(filters: EventSearchFilters, nowIso: string): EventRecord[] {
    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (!filters.includePast) {
      clauses.push('date_time > ?');
      params.push(nowIso);
    }
    if (filters.name) {
      clauses.push("LOWER(name) LIKE ? ESCAPE '\\'");
      params.push(`%${escapeLike(filters.name)}%`);
    }
    if (filters.venue) {
      clauses.push("LOWER(venue) LIKE ? ESCAPE '\\'");
      params.push(`%${escapeLike(filters.venue)}%`);
    }
    if (filters.category) {
      clauses.push('LOWER(category) = ?');
      params.push(filters.category.toLowerCase());
    }
    if (filters.startDate) {
      clauses.push('date_time >= ?');
      params.push(filters.startDate);
    }
    if (filters.endDate) {
      clauses.push('date_time <= ?');
      params.push(filters.endDate);
    }
    if (filters.minPrice !== undefined) {
      clauses.push('ticket_price >= ?');
      params.push(filters.minPrice);
    }
    if (filters.maxPrice !== undefined) {
      clauses.push('ticket_price <= ?');
      params.push(filters.maxPrice);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT ${EVENT_COLUMNS} FROM events ${where} ORDER BY date_time ASC`)
      .all(...params) as EventRow[];
    return rows.map(mapEventRow);
  }

  update(id: number, input: UpdateEventInput): EventRecord | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }

    const updatedAt = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE events
         SET event_code = ?, name = ?, venue = ?, category = ?,
             date_time = ?, ticket_price = ?, seats_available = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        input.eventCode ?? existing.eventCode,
        input.name ?? existing.name,
        input.venue ?? existing.venue,
        input.category ?? existing.category,
        input.dateTime ?? existing.dateTime,
        input.ticketPrice ?? existing.ticketPrice,
        input.seatsAvailable ?? existing.seatsAvailable,
        updatedAt,
        id
      );

    return this.findById(id);
  }

  delete(id: number): boolean {
    const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return result.changes > 0;
  }

  addSeats(id: number, seats: number): EventRecord | undefined {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `UPDATE events
         SET seats_available = seats_available + ?, updated_at = ?
         WHERE id = ?`
      )
      .run(seats, now, id);
    if (result.changes === 0) {
      return undefined;
    }
    return this.findById(id);
  }
}
