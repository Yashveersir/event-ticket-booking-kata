import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type Express } from 'express';
import type Database from 'better-sqlite3';
import { initializeDatabase } from './db/database.js';
import { AppError, errorHandler } from './errors.js';
import { authenticate } from './middleware/authMiddleware.js';
import { SqliteBookingRepository } from './repositories/bookingRepository.js';
import { SqliteEventRepository } from './repositories/eventRepository.js';
import { SqliteUserRepository } from './repositories/userRepository.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createBookingRouter } from './routes/bookingRoutes.js';
import { createEventRouter } from './routes/eventRoutes.js';
import { AuthService } from './services/authService.js';
import { BookingService } from './services/bookingService.js';
import { EventService } from './services/eventService.js';

export interface AppConfig {
  dbPath: string;
  jwtSecret: string;
  staticDir?: string;
}

export interface CreatedApp {
  app: Express;
  db: Database.Database;
  close: () => void;
}

export function createApp(config: AppConfig): CreatedApp {
  const db = initializeDatabase(config.dbPath);
  const userRepo = new SqliteUserRepository(db);
  const eventRepo = new SqliteEventRepository(db);
  const bookingRepo = new SqliteBookingRepository(db);

  const authService = new AuthService(userRepo, config.jwtSecret);
  const eventService = new EventService(eventRepo);
  const bookingService = new BookingService(bookingRepo);
  const requireAuth = authenticate(authService);

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authService));
  app.use('/api/events', requireAuth, createEventRouter(eventService, bookingService));
  app.use('/api/bookings', requireAuth, createBookingRouter(bookingService));

  app.use('/api', (_req, _res, next) => {
    next(new AppError(404, 'API endpoint not found'));
  });

  if (config.staticDir) {
    const indexHtml = path.join(config.staticDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      app.use(express.static(config.staticDir));
      app.get('*', (_req, res) => {
        res.sendFile(indexHtml);
      });
    }
  }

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
