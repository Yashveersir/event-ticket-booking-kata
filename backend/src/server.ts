import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { seedIfEmpty } from './db/seed.js';

const PORT = Number(process.env.PORT || 4000);
const DB_PATH = process.env.DB_PATH || './data/events.db';
const JWT_SECRET = process.env.JWT_SECRET || 'dev-event-booking-secret-change-me';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const frontendDist = path.resolve(currentDir, '../../frontend/dist');

const { app, db } = createApp({
  dbPath: DB_PATH,
  jwtSecret: JWT_SECRET,
  staticDir: frontendDist
});

if (process.env.AUTO_SEED !== 'false') {
  seedIfEmpty(db);
}

app.listen(PORT, () => {
  console.log(`Event Ticket Booking API running on http://localhost:${PORT}`);
});
