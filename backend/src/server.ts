import 'dotenv/config';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 4000);
const DB_PATH = process.env.DB_PATH || './data/events.db';
const JWT_SECRET = process.env.JWT_SECRET || 'dev-event-booking-secret-change-me';

const { app } = createApp({ dbPath: DB_PATH, jwtSecret: JWT_SECRET });

app.listen(PORT, () => {
  console.log(`Event Ticket Booking API running on http://localhost:${PORT}`);
});
