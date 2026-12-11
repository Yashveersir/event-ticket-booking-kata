import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type Database from 'better-sqlite3';
import type { UserRole } from '../../src/types.js';

export interface TestDbContext {
  dbPath: string;
  cleanup: () => void;
}

export function createTempDbPath(prefix = 'event-booking-test'): TestDbContext {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${prefix}-`));
  const dbPath = path.join(dir, 'test.db');
  return {
    dbPath,
    cleanup: () => {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };
}

export function createSeededUserToken(
  db: Database.Database,
  jwtSecret: string,
  options: { name: string; email: string; role: UserRole }
): { userId: number; token: string } {
  const passwordHash = bcrypt.hashSync('TestPass123!', 4);
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(options.name, options.email.toLowerCase(), passwordHash, options.role, new Date().toISOString());

  const userId = Number(result.lastInsertRowid);
  const token = jwt.sign(
    { userId, email: options.email.toLowerCase(), role: options.role },
    jwtSecret,
    { expiresIn: '1h' }
  );

  return { userId, token };
}

export function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

