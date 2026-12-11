import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  createSeededUserToken,
  createTempDbPath,
  futureIso,
  type TestDbContext
} from './helpers/testDb.js';

const JWT_SECRET = 'test-secret-key';

describe('Bookings API (/api/events/:id/book, /add-seats, /api/bookings)', () => {
  let dbCtx: TestDbContext;
  let app: ReturnType<typeof createApp>['app'];
  let closeAppDb: () => void;
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;

  beforeEach(() => {
    dbCtx = createTempDbPath('bookings-test');
    const created = createApp({ dbPath: dbCtx.dbPath, jwtSecret: JWT_SECRET });
    app = created.app;
    closeAppDb = created.close;

    adminToken = createSeededUserToken(created.db, JWT_SECRET, {
      name: 'Admin',
      email: 'admin@example.com',
      role: 'admin'
    }).token;

    userToken = createSeededUserToken(created.db, JWT_SECRET, {
      name: 'Alice',
      email: 'alice@example.com',
      role: 'user'
    }).token;

    otherUserToken = createSeededUserToken(created.db, JWT_SECRET, {
      name: 'Bob',
      email: 'bob@example.com',
      role: 'user'
    }).token;
  });

  afterEach(() => {
    closeAppDb();
    dbCtx.cleanup();
  });

  async function seedEvent(overrides: Record<string, unknown> = {}) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'BOOK-01',
        name: 'Symphony Live',
        venue: 'Grand Hall',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 750,
        seatsAvailable: 10,
        ...overrides
      });
    return res.body.event as { id: number; seatsAvailable: number; ticketPrice: number };
  }

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decrements seatsAvailable, and snapshots totalPrice', async () => {
      const event = await seedEvent({ ticketPrice: 500, seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking).toMatchObject({
        id: expect.any(Number),
        eventId: event.id,
        tickets: 3,
        totalPrice: 1500,
        status: 'confirmed',
        bookedAt: expect.any(String)
      });

      // Even if admin updates ticketPrice later, historical booking totalPrice stays 1500
      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 900 });

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listRes.body.events[0].seatsAvailable).toBe(7);

      const myBookings = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);
      expect(myBookings.body.bookings[0].totalPrice).toBe(1500);
    });

    it('rejects invalid ticket counts (0, negative, float, exceeding seats) without changing seats', async () => {
      const event = await seedEvent({ seatsAvailable: 4 });

      for (const badTickets of [0, -2, 1.5, 5]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: badTickets });
        expect(res.status).toBe(400);
      }

      const eventsRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventsRes.body.events[0].seatsAvailable).toBe(4);
    });

    it('rejects booking an event whose dateTime has already passed', async () => {
      const pastEvent = await seedEvent({
        eventCode: 'PAST-BOOK',
        dateTime: futureIso(-1),
        seatsAvailable: 20
      });

      const res = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|started/i);
    });

    it('prevents overselling when concurrent requests race for remaining seats', async () => {
      const event = await seedEvent({ eventCode: 'RACE-1', seatsAvailable: 6 });

      const [r1, r2] = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 4 }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${otherUserToken}`)
          .send({ tickets: 4 })
      ]);

      const statuses = [r1.status, r2.status].sort();
      expect(statuses).toEqual([201, 400]);

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listRes.body.events[0].seatsAvailable).toBe(2);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows admin to add seats and rejects non-admin (403)', async () => {
      const event = await seedEvent({ seatsAvailable: 5 });

      const forbidden = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 25 });
      expect(forbidden.status).toBe(403);

      const ok = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(ok.status).toBe(200);
      expect(ok.body.event.seatsAvailable).toBe(55);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('lists only the logged-in user bookings and supports single cancellation before start', async () => {
      const event = await seedEvent({ seatsAvailable: 10, ticketPrice: 250 });

      const aliceBook = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ tickets: 2 });

      const aliceList = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);
      expect(aliceList.status).toBe(200);
      expect(aliceList.body.bookings).toHaveLength(1);
      expect(aliceList.body.bookings[0].tickets).toBe(4);

      const bookingId = aliceBook.body.booking.id;

      // Another user cannot cancel Alice's booking
      const bobCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${otherUserToken}`);
      expect(bobCancel.status).toBe(403);

      // Alice cancels her booking -> seats restored from 4 to 8
      const aliceCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(aliceCancel.status).toBe(200);
      expect(aliceCancel.body.booking.status).toBe('cancelled');

      const eventsAfter = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventsAfter.body.events[0].seatsAvailable).toBe(8);

      // Cannot cancel twice
      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(secondCancel.status).toBe(409);

      const eventsFinal = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventsFinal.body.events[0].seatsAvailable).toBe(8);
    });

    it('rejects cancelling a booking after the event has started', async () => {
      const soonDate = new Date(Date.now() + 2000).toISOString();
      const event = await seedEvent({
        eventCode: 'SOON-1',
        dateTime: soonDate,
        seatsAvailable: 5
      });

      const booked = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      const bookingId = booked.body.booking.id;

      // Move event start time into the past via admin update to simulate started event
      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: futureIso(-1) });

      const cancelPast = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(cancelPast.status).toBe(400);
      expect(cancelPast.body.error).toMatch(/started|past/i);
    });
  });
});
