import 'dotenv/config';
import bcrypt from 'bcryptjs';
import type Database from 'better-sqlite3';
import { initializeDatabase } from './database.js';
import { SqliteEventRepository } from '../repositories/eventRepository.js';
import { SqliteUserRepository } from '../repositories/userRepository.js';

const DB_PATH = process.env.DB_PATH || './data/events.db';
const ADMIN_NAME = process.env.ADMIN_NAME || 'System Admin';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@events.local').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AdminPass123!';

function addDaysIso(days: number, hour = 19): string {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
}

export function seedDatabaseOnConnection(db: Database.Database): void {
  const users = new SqliteUserRepository(db);
  const events = new SqliteEventRepository(db);

  if (!users.findByEmail(ADMIN_EMAIL)) {
    users.create({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      passwordHash: bcrypt.hashSync(ADMIN_PASSWORD, 10),
      role: 'admin'
    });
  }

  const demoUserEmail = 'alex@events.local';
  if (!users.findByEmail(demoUserEmail)) {
    users.create({
      name: 'Alex Rivera',
      email: demoUserEmail,
      passwordHash: bcrypt.hashSync('UserPass123!', 10),
      role: 'user'
    });
  }

  const sampleEvents = [
    {
      eventCode: 'CON-2026-01',
      name: 'Midnight Synthwave Live',
      venue: 'Indira Gandhi Arena, New Delhi',
      category: 'concert',
      dateTime: addDaysIso(5, 19),
      ticketPrice: 1499,
      seatsAvailable: 85
    },
    {
      eventCode: 'CONF-2026-02',
      name: 'Craftsmanship & TDD Summit',
      venue: 'NIMHANS Convention Centre, Bengaluru',
      category: 'conference',
      dateTime: addDaysIso(10, 9),
      ticketPrice: 2999,
      seatsAvailable: 140
    },
    {
      eventCode: 'SPT-2026-03',
      name: 'Premier T20 Floodlight Clash',
      venue: 'Wankhede Stadium, Mumbai',
      category: 'sports',
      dateTime: addDaysIso(14, 18),
      ticketPrice: 1850,
      seatsAvailable: 250
    },
    {
      eventCode: 'THT-2026-04',
      name: 'The Glass Menagerie Revival',
      venue: 'Prithvi Theatre, Mumbai',
      category: 'theatre',
      dateTime: addDaysIso(7, 20),
      ticketPrice: 750,
      seatsAvailable: 0
    },
    {
      eventCode: 'CON-2026-05',
      name: 'Acoustic Horizon Unplugged',
      venue: 'Phoenix Marketcity Courtyard, Pune',
      category: 'concert',
      dateTime: addDaysIso(21, 19),
      ticketPrice: 999,
      seatsAvailable: 60
    }
  ];

  for (const evt of sampleEvents) {
    if (!events.findByCode(evt.eventCode)) {
      events.create(evt);
    }
  }
}

export function seedIfEmpty(db: Database.Database): boolean {
  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (row.count > 0) {
    return false;
  }
  seedDatabaseOnConnection(db);
  return true;
}

export function seedDatabase(dbPath = DB_PATH): void {
  const db = initializeDatabase(dbPath);
  seedDatabaseOnConnection(db);
  db.close();
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))) {
  seedDatabase();
  console.log('Seed completed cleanly.');
}
