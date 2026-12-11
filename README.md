# Marquee: Event Ticket Booking System

Marquee is a full-stack event ticket booking app built with Node.js, TypeScript, Express, SQLite (`better-sqlite3`), React, and Tailwind CSS using test-driven development.

## What it does

The backend exposes a protected REST API under `/api` backed by a file-based SQLite database. Public users can register and sign in with JWT tokens, browse upcoming events, search by title, venue, category, date range, or price range, book whole-number ticket quantities, view their reservations, and cancel upcoming bookings before the event starts.

Admin accounts have access to create, edit, and delete events, enforce unique event codes, and add seats to existing events. Ticket purchases and cancellations run inside SQLite transactions so concurrent requests cannot oversell seats or double-refund a cancelled booking.

The React frontend uses a warm-paper box-office layout with `Instrument Serif`, `Plus Jakarta Sans`, and `JetBrains Mono` typography. Each listing shows live seat counts, disables booking when sold out or already started, opens a slide-over checkout drawer with a ticket stepper, and exposes an admin inventory view when signed in as an administrator.

## Local setup

Requires Node.js 20 or newer (tested on `v24.20.0`) and npm 10 or newer.

1. Install dependencies for both workspaces:

```bash
npm run install:all
```

2. Optionally copy `backend/.env.example` to `backend/.env` if you want to override the server port, JWT secret, or admin seed credentials:

```bash
cp backend/.env.example backend/.env
```

3. Seed the local SQLite database (`./backend/data/events.db`) with a demo user, an admin account, and five upcoming events:

```bash
npm run seed
```

Seeded accounts:
- Admin: `admin@events.local` / `AdminPass123!`
- Standard user: `alex@events.local` / `UserPass123!`

4. Start the API and frontend dev servers in two terminals:

```bash
# Terminal 1: Express API on http://localhost:4000
npm run dev:backend

# Terminal 2: Vite + React SPA on http://localhost:5173
npm run dev:frontend
```

5. Run tests and production builds:

```bash
npm test
npm --prefix backend run test:coverage
npm run build
npm start   # serves API + built frontend together on http://localhost:4000
```

A `render.yaml` blueprint is included at the repository root for single-service deployment on Render (`npm run install:all && npm run build` then `npm start`, with automatic demo seeding when the SQLite `users` table is empty).

## API routes

- `POST /api/auth/register` creates a standard user account and returns a JWT.
- `POST /api/auth/login` verifies credentials and returns a JWT.
- `GET /api/events` lists upcoming events in chronological order (requires auth).
- `GET /api/events/search` filters upcoming events by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, and `maxPrice` (requires auth).
- `POST /api/events` creates an event with a unique `eventCode` (admin only).
- `PUT /api/events/:id` updates an event while keeping `eventCode` unique (admin only).
- `DELETE /api/events/:id` removes an event (admin only).
- `POST /api/events/:id/book` books `{ tickets }` inside a transaction and stores `totalPrice` at booking time (requires auth).
- `POST /api/events/:id/add-seats` adds `{ seats }` to an event (admin only).
- `GET /api/bookings/me` returns bookings for the signed-in user (requires auth).
- `POST /api/bookings/:id/cancel` cancels an upcoming booking owned by the caller and restores seats (requires auth).

## Test report

Full test output and coverage metrics are recorded in [docs/test-report.md](docs/test-report.md). All 28 backend integration tests (95.24% statement/line coverage, 100% function coverage) and 5 frontend component tests pass, and both TypeScript and Vite production builds succeed.

## Screenshots

### Sign in and registration
![Marquee Login](docs/screenshots/01-login.png)

### Upcoming events and filters
![Marquee Events](docs/screenshots/02-events-dashboard.png)

### My bookings
![Marquee My Bookings](docs/screenshots/03-my-bookings.png)

### Admin box-office console
![Marquee Admin](docs/screenshots/04-admin-panel.png)

## My AI Usage

I used Antigravity (powered by Gemini) inside my editor as a coding partner and browser test runner while building this kata.

I started by breaking down the spec and Google Form requirements, then settled on Express with `better-sqlite3` and React with Tailwind CSS so evaluators can run the whole app locally without installing a separate database server. From there I worked through backend auth, event management, and booking transactions using Red-Green-Refactor TDD: writing failing Vitest and Supertest specs first, running them to confirm the failure, implementing the smallest SQLite repository and service code to pass, and cleaning up error handling afterwards.

After the API passed, I used the same test-first loop for the React frontend, then rebuilt the UI when the first pass looked too much like a generic dark-mode template. Moving to a light warm-paper layout with serif titles, tabular monospace numbers, and a slide-over ticket drawer made the booking and wallet screens much easier to scan. I also ran a code audit that caught three real issues: malformed JSON requests returning HTTP 500 instead of 400, valid JWTs for deleted users causing foreign-key failures, and controlled number inputs resetting to zero when cleared.

AI sped up writing test matrices, Zod schemas, and Tailwind markup, which left more time to think through transaction boundaries (`seats_available >= tickets` inside SQLite `UPDATE` statements) and UX edge cases. Reviewing tool output directly still mattered, since React Testing Library flagged an `act(...)` warning from a mismatched `localStorage` session check and `tsc -b` caught missing `vite/client` type definitions. Every AI-assisted commit carries a `Co-authored-by` trailer, and the raw session transcript is saved in [`prompts/`](prompts/).
