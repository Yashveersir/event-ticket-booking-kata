import { AppError } from '../errors.js';
import type {
  CreateEventInput,
  EventSearchFilters,
  IEventRepository,
  UpdateEventInput
} from '../repositories/eventRepository.js';
import type { EventRecord } from '../types.js';

export class EventService {
  constructor(private readonly events: IEventRepository) {}

  createEvent(input: CreateEventInput): EventRecord {
    const normalizedCode = input.eventCode.trim().toUpperCase();
    if (this.events.findByCode(normalizedCode)) {
      throw new AppError(409, `Event code '${normalizedCode}' already exists`);
    }

    return this.events.create({
      ...input,
      eventCode: normalizedCode,
      name: input.name.trim(),
      venue: input.venue.trim(),
      category: input.category.trim().toLowerCase(),
      dateTime: new Date(input.dateTime).toISOString()
    });
  }

  listUpcomingEvents(): EventRecord[] {
    return this.events.findUpcoming(new Date().toISOString());
  }

  searchEvents(filters: EventSearchFilters): EventRecord[] {
    return this.events.search(
      {
        ...filters,
        startDate: filters.startDate ? new Date(filters.startDate).toISOString() : undefined,
        endDate: filters.endDate ? new Date(filters.endDate).toISOString() : undefined
      },
      new Date().toISOString()
    );
  }

  updateEvent(id: number, input: UpdateEventInput): EventRecord {
    const existing = this.events.findById(id);
    if (!existing) {
      throw new AppError(404, 'Event not found');
    }

    let normalizedCode: string | undefined;
    if (input.eventCode !== undefined) {
      normalizedCode = input.eventCode.trim().toUpperCase();
      const byCode = this.events.findByCode(normalizedCode);
      if (byCode && byCode.id !== id) {
        throw new AppError(409, `Event code '${normalizedCode}' already exists`);
      }
    }

    return this.events.update(id, {
      ...input,
      eventCode: normalizedCode,
      name: input.name?.trim(),
      venue: input.venue?.trim(),
      category: input.category?.trim().toLowerCase(),
      dateTime: input.dateTime ? new Date(input.dateTime).toISOString() : undefined
    })!;
  }

  deleteEvent(id: number): void {
    const deleted = this.events.delete(id);
    if (!deleted) {
      throw new AppError(404, 'Event not found');
    }
  }

  addSeats(id: number, seats: number): EventRecord {
    if (!Number.isInteger(seats) || seats < 1) {
      throw new AppError(400, 'Seats to add must be a whole number of at least 1');
    }

    const updated = this.events.addSeats(id, seats);
    if (!updated) {
      throw new AppError(404, 'Event not found');
    }
    return updated;
  }
}
