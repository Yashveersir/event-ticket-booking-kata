import cors from 'cors';
import express, { type Express } from 'express';
import type Database from 'better-sqlite3';
import { initializeDatabase } from './db/database.js';
import { errorHandler } from './errors.js';
import { authenticate } from './middleware/authMiddleware.js';
import { SqliteUserRepository } from './repositories/userRepository.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { AuthService } from './services/authService.js';

export interface AppConfig {
  dbPath: string;
  jwtSecret: string;
}

export interface CreatedApp {
  app: Express;
  db: Database.Database;
  close: () => void;
}

export function createApp(config: AppConfig): CreatedApp {
  const db = initializeDatabase(config.dbPath);
  const userRepo = new SqliteUserRepository(db);
  const authService = new AuthService(userRepo, config.jwtSecret);
  const requireAuth = authenticate(authService);

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authService));

  // Protected stub route verified by auth middleware tests until events router is wired.
  app.get('/api/events', requireAuth, (_req, res) => {
    res.json({ events: [] });
  });

  app.use(errorHandler);

  return {
    app,
    db,
    close: () => {
      if (db.open) {
        db.close();
      }
    }
  };
}
