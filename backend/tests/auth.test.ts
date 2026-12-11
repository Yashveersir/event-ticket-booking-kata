import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createTempDbPath, type TestDbContext } from './helpers/testDb.js';

describe('Auth API (/api/auth)', () => {
  let dbCtx: TestDbContext;
  let closeAppDb: () => void;
  let app: ReturnType<typeof createApp>['app'];
  let db: ReturnType<typeof createApp>['db'];

  beforeEach(() => {
    dbCtx = createTempDbPath('auth-test');
    const created = createApp({ dbPath: dbCtx.dbPath, jwtSecret: 'test-secret-key' });
    app = created.app;
    db = created.db;
    closeAppDb = created.close;
  });

  afterEach(() => {
    closeAppDb();
    dbCtx.cleanup();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user with hashed password and returns a JWT token', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Alice Johnson',
          email: 'Alice@Example.com',
          password: 'password123'
        });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toEqual({
        id: expect.any(Number),
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user'
      });
      expect(res.body.user.password).toBeUndefined();
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rejects self-escalation to admin role on public registration', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Sneaky User',
          email: 'sneaky@example.com',
          password: 'password123',
          role: 'admin'
        });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('user');
    });

    it('rejects duplicate email registration with 409', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({ name: 'Alice', email: 'alice@example.com', password: 'password123' });

      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Alice Two', email: 'ALICE@example.com', password: 'password123' });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already exists/i);
    });

    it('rejects invalid input with 400', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: '', email: 'not-an-email', password: '123' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in a registered user and returns a valid JWT token', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({ name: 'Bob', email: 'bob@example.com', password: 'secret123' });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'BOB@example.com', password: 'secret123' });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toEqual({
        id: expect.any(Number),
        name: 'Bob',
        email: 'bob@example.com',
        role: 'user'
      });
    });

    it('rejects invalid password or unknown email with 401', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({ name: 'Bob', email: 'bob@example.com', password: 'secret123' });

      const wrongPass = await request(app)
        .post('/api/auth/login')
        .send({ email: 'bob@example.com', password: 'wrongpassword' });
      expect(wrongPass.status).toBe(401);

      const unknownEmail = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'secret123' });
      expect(unknownEmail.status).toBe(401);
    });
  });

  describe('Protected route authorization', () => {
    it('rejects requests without a Bearer token with 401', async () => {
      const res = await request(app).get('/api/events');
      expect(res.status).toBe(401);
    });

    it('rejects requests with an invalid token with 401', async () => {
      const res = await request(app)
        .get('/api/events')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(res.status).toBe(401);
    });

    it('rejects a token whose user record no longer exists with 401', async () => {
      const reg = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Temp', email: 'temp@example.com', password: 'password123' });
      db.prepare('DELETE FROM users WHERE id = ?').run(reg.body.user.id);

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${reg.body.token}`);
      expect(res.status).toBe(401);
    });

    it('returns 400 for malformed JSON payloads instead of 500', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{bad-json');
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/json/i);
    });

    it('rejects an empty Bearer token with 401 and returns JSON 404 for unknown API routes', async () => {
      const emptyBearer = await request(app)
        .get('/api/events')
        .set('Authorization', 'Bearer   ');
      expect(emptyBearer.status).toBe(401);

      const notFound = await request(app).get('/api/does-not-exist');
      expect(notFound.status).toBe(404);
      expect(notFound.body.error).toMatch(/not found/i);
    });
  });
});
