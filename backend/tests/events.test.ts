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

describe('Events API (/api/events)', () => {
  let dbCtx: TestDbContext;
  let app: ReturnType<typeof createApp>['app'];
  let closeAppDb: () => void;
  let adminToken: string;
  let userToken: string;

  beforeEach(() => {
    dbCtx = createTempDbPath('events-test');
    const created = createApp({ dbPath: dbCtx.dbPath, jwtSecret: JWT_SECRET });
    app = created.app;
    closeAppDb = created.close;

    adminToken = createSeededUserToken(created.db, JWT_SECRET, {
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin'
    }).token;

    userToken = createSeededUserToken(created.db, JWT_SECRET, {
      name: 'Normal User',
      email: 'user@example.com',
      role: 'user'
    }).token;
  });

  afterEach(() => {
    closeAppDb();
    dbCtx.cleanup();
  });

  describe('POST /api/events', () => {
    it('allows admin to create a new event', async () => {
      const dateTime = futureIso(5);
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'conf-2027',
          name: 'TypeScript Summit',
          venue: 'Bengaluru Convention Center',
          category: 'conference',
          dateTime,
          ticketPrice: 1499,
          seatsAvailable: 120
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        id: expect.any(Number),
        eventCode: 'CONF-2027',
        name: 'TypeScript Summit',
        venue: 'Bengaluru Convention Center',
        category: 'conference',
        dateTime,
        ticketPrice: 1499,
        seatsAvailable: 120
      });
    });

    it('forbids non-admin users from creating events (403)', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'CONF-2027',
          name: 'TypeScript Summit',
          venue: 'Bengaluru',
          category: 'conference',
          dateTime: futureIso(5),
          ticketPrice: 500,
          seatsAvailable: 50
        });

      expect(res.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409', async () => {
      const payload = {
        eventCode: 'ROCK-01',
        name: 'Rock Night',
        venue: 'Mumbai Arena',
        category: 'concert',
        dateTime: futureIso(3),
        ticketPrice: 999,
        seatsAvailable: 100
      };

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      const dup = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...payload, eventCode: 'rock-01', name: 'Another Concert' });

      expect(dup.status).toBe(409);
      expect(dup.body.error).toMatch(/event code/i);
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events sorted chronologically', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'PAST-01',
          name: 'Past Show',
          venue: 'Old Hall',
          category: 'theatre',
          dateTime: futureIso(-2),
          ticketPrice: 300,
          seatsAvailable: 20
        });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'FUT-02',
          name: 'Later Concert',
          venue: 'Stadium',
          category: 'concert',
          dateTime: futureIso(10),
          ticketPrice: 800,
          seatsAvailable: 200
        });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'FUT-01',
          name: 'Sooner Match',
          venue: 'Arena',
          category: 'sports',
          dateTime: futureIso(2),
          ticketPrice: 500,
          seatsAvailable: 100
        });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'FUT-01',
        'FUT-02'
      ]);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      const samples = [
        {
          eventCode: 'CON-1',
          name: 'Indie Jazz Night',
          venue: 'Blue Note Delhi',
          category: 'concert',
          dateTime: futureIso(3),
          ticketPrice: 600,
          seatsAvailable: 40
        },
        {
          eventCode: 'TEC-1',
          name: 'AI Builders Conf',
          venue: 'Hyderabad Tech Hub',
          category: 'conference',
          dateTime: futureIso(12),
          ticketPrice: 2500,
          seatsAvailable: 300
        },
        {
          eventCode: 'SPT-1',
          name: 'City Derby Finals',
          venue: 'Mumbai Stadium',
          category: 'sports',
          dateTime: futureIso(6),
          ticketPrice: 1200,
          seatsAvailable: 500
        }
      ];

      for (const sample of samples) {
        await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(sample);
      }
    });

    it('filters by name, venue, category, price range, and date range', async () => {
      const byName = await request(app)
        .get('/api/events/search?name=jazz')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CON-1']);

      const byVenue = await request(app)
        .get('/api/events/search?venue=Mumbai')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['SPT-1']);

      const byCategoryAndPrice = await request(app)
        .get('/api/events/search?category=conference&minPrice=2000&maxPrice=3000')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategoryAndPrice.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['TEC-1']);

      const byDateRange = await request(app)
        .get(`/api/events/search?startDate=${encodeURIComponent(futureIso(4))}&endDate=${encodeURIComponent(futureIso(8))}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDateRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['SPT-1']);
    });

    it('treats SQL LIKE wildcards (% and _) as literal characters in name/venue search', async () => {
      const literalWildcard = await request(app)
        .get('/api/events/search?name=%25')
        .set('Authorization', `Bearer ${userToken}`);
      expect(literalWildcard.status).toBe(200);
      expect(literalWildcard.body.events).toHaveLength(0);
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id', () => {
    it('allows admin to update an event while enforcing unique eventCode', async () => {
      const e1 = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-1',
          name: 'Event One',
          venue: 'Hall A',
          category: 'theatre',
          dateTime: futureIso(4),
          ticketPrice: 400,
          seatsAvailable: 50
        });

      const e2 = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-2',
          name: 'Event Two',
          venue: 'Hall B',
          category: 'theatre',
          dateTime: futureIso(5),
          ticketPrice: 450,
          seatsAvailable: 60
        });

      // Updating own event keeping same eventCode works
      const sameCodeUpdate = await request(app)
        .put(`/api/events/${e1.body.event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EVT-1', name: 'Event One Revised', ticketPrice: 550 });

      expect(sameCodeUpdate.status).toBe(200);
      expect(sameCodeUpdate.body.event.name).toBe('Event One Revised');
      expect(sameCodeUpdate.body.event.ticketPrice).toBe(550);

      // Updating to another event's eventCode fails with 409
      const conflictUpdate = await request(app)
        .put(`/api/events/${e1.body.event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EVT-2' });

      expect(conflictUpdate.status).toBe(409);

      // Non-admin update rejected
      const forbiddenUpdate = await request(app)
        .put(`/api/events/${e2.body.event.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      expect(forbiddenUpdate.status).toBe(403);
    });

    it('allows admin to delete an event and rejects non-admin delete', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DEL-1',
          name: 'Delete Me',
          venue: 'Hall C',
          category: 'concert',
          dateTime: futureIso(7),
          ticketPrice: 200,
          seatsAvailable: 10
        });

      const eventId = created.body.event.id;

      const userDel = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userDel.status).toBe(403);

      const adminDel = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminDel.status).toBe(200);

      const missingDel = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingDel.status).toBe(404);
    });
  });
});
