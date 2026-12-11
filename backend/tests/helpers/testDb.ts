import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type Database from 'better-sqlite3';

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

export function closeDbSafely(db: Database.Database | undefined): void {
  if (db && db.open) {
    db.close();
  }
}
