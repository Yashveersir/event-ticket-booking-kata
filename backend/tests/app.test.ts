import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { seedIfEmpty } from '../src/db/seed.js';
import { createTempDbPath, type TestDbContext } from './helpers/testDb.js';

describe('Production SPA serving & auto-seed', () => {
  let dbCtx: TestDbContext;
  let staticDir: string;
  let closeAppDb: () => void;

  beforeEach(() => {
    dbCtx = createTempDbPath('app-prod-test');
    staticDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spa-dist-'));
    fs.writeFileSync(path.join(staticDir, 'index.html'), '<!doctype html><html><body>Marquee</body></html>');
  });

  afterEach(() => {
    closeAppDb?.();
    dbCtx.cleanup();
    fs.rmSync(staticDir, { recursive: true, force: true });
  });

  it('serves static SPA assets and index.html fallback without shadowing /api routes', async () => {
    const created = createApp({
      dbPath: dbCtx.dbPath,
      jwtSecret: 'test-secret',
      staticDir
    });
    closeAppDb = created.close;

    const rootRes = await request(created.app).get('/');
    expect(rootRes.status).toBe(200);
    expect(rootRes.text).toContain('Marquee');

    const spaRouteRes = await request(created.app).get('/bookings');
    expect(spaRouteRes.status).toBe(200);
    expect(spaRouteRes.text).toContain('Marquee');

    const healthRes = await request(created.app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body).toEqual({ status: 'ok' });

    const apiNotFound = await request(created.app).get('/api/missing');
    expect(apiNotFound.status).toBe(404);
    expect(apiNotFound.body).toEqual({ error: 'API endpoint not found' });
  });

  it('seedIfEmpty populates demo users and events only when database has zero users', () => {
    const created = createApp({ dbPath: dbCtx.dbPath, jwtSecret: 'test-secret' });
    closeAppDb = created.close;

    const seededFirst = seedIfEmpty(created.db);
    expect(seededFirst).toBe(true);

    const userCount = (created.db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number }).count;
    const eventCount = (created.db.prepare('SELECT COUNT(*) AS count FROM events').get() as { count: number }).count;
    expect(userCount).toBe(2);
    expect(eventCount).toBe(5);

    const seededSecond = seedIfEmpty(created.db);
    expect(seededSecond).toBe(false);
  });
});
