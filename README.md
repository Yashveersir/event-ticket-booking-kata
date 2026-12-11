# StagePass — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **Test-Driven Development (TDD)** using **Node.js, TypeScript, Express, SQLite (`better-sqlite3`), React, and Tailwind CSS**.

---

## Features

### Backend REST API (`/api`)
- **JWT Authentication & Role-Based Access Control:**
  - `POST /api/auth/register` — Registers a standard user (`bcryptjs` password hashing, prevents role self-escalation).
  - `POST /api/auth/login` — Issues a signed JWT token (`24h`).
- **Events Management (Protected):**
  - `GET /api/events` — Lists upcoming events sorted chronologically.
  - `GET /api/events/search` — Filters events by `name`, `venue`, `category`, date range (`startDate`, `endDate`), and price range (`minPrice`, `maxPrice`).
  - `POST /api/events` *(Admin only)* — Creates an event while enforcing unique `eventCode`.
  - `PUT /api/events/:id` *(Admin only)* — Updates event details with unique `eventCode` validation.
  - `DELETE /api/events/:id` *(Admin only)* — Deletes an event.
- **Bookings & Seat Inventory (Protected):**
  - `POST /api/events/:id/book` — Atomically books whole-number tickets (`>= 1` and `<= seatsAvailable`) inside a SQLite transaction, rejects past events, snapshots `totalPrice`, and decrements `seatsAvailable`.
  - `POST /api/events/:id/add-seats` *(Admin only)* — Adds seats to an event.
  - `GET /api/bookings/me` — Returns the authenticated user's booking history with event metadata.
  - `POST /api/bookings/:id/cancel` — Atomically cancels a booking (owner only, before event start, single-use) and restores tickets to `seatsAvailable`.

### Frontend SPA (`React + TypeScript + Tailwind CSS`)
- **Login & Registration** forms with clear inline error handling.
- **Upcoming Events Dashboard** with multi-criteria search/filter bar and interactive ticket booking modal.
- **Availability Guards:** `Book` button is automatically disabled for sold-out (`0` seats) or already-started events.
- **My Bookings** page showing booking statuses (`confirmed` / `cancelled`), pricing, and cancellation controls.
- **Admin Dashboard** (visible only to `admin` users) to create, edit, delete events, and add seats.

---

## Local Setup & Run Instructions

### Prerequisites
- Node.js `>= 20` (tested on `v24.20.0`)
- npm `>= 10`

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment (Optional)
Copy `backend/.env.example` to `backend/.env` if you wish to customize port, JWT secret, or seeded admin credentials:
```bash
cp backend/.env.example backend/.env
```

### 3. Seed Sample Data
Provisions an Admin user, a demo standard user, and 5 upcoming sample events in `./backend/data/events.db`:
```bash
npm run seed
```

Default seeded accounts:
- **Admin:** `admin@events.local` / `AdminPass123!`
- **Standard User:** `alex@events.local` / `UserPass123!`

### 4. Start Backend & Frontend Dev Servers
Run in two terminals:
```bash
# Terminal 1 — Express API (http://localhost:4000)
npm run dev:backend

# Terminal 2 — Vite + React SPA (http://localhost:5173)
npm run dev:frontend
```

### 5. Run Tests & Production Builds
```bash
# Run all backend + frontend tests
npm test

# Backend tests with V8 coverage
npm --prefix backend run test:coverage

# TypeScript + Vite production builds
npm run build
```

---

## Test Report

Full suite and coverage details are documented in [docs/test-report.md](docs/test-report.md):
- **Backend:** 21/21 tests passing (`95.27%` statement/line coverage, `100%` function coverage) against real file-backed SQLite databases.
- **Frontend:** 4/4 React Testing Library component & workflow tests passing.
- **End-to-End:** Verified live in browser across auth, search, booking, cancellation, and admin flows with zero console or network errors.

---

## Screenshots

### 1. Authentication (Login / Register)
![StagePass Login](docs/screenshots/01-login.png)

### 2. Upcoming Events Dashboard & Search
![Upcoming Events Dashboard](docs/screenshots/02-events-dashboard.png)

### 3. My Bookings & Cancellation
![My Bookings](docs/screenshots/03-my-bookings.png)

### 4. Admin Event & Seat Management
![Admin Panel](docs/screenshots/04-admin-panel.png)

---

## My AI Usage

### Which AI Tools I Used
- **Antigravity (Gemini)**: Used inside my IDE workspace as an engineering pair programmer and browser QA runner throughout the project lifecycle.

### How I Used Them
1. **Requirements Analysis & Architecture Planning:** Reviewed the Event Ticket Booking System specification and Google Form submission requirements, then designed a layered SOLID architecture (repositories, services, middleware, routes, and React SPA) with file-backed SQLite and atomic transactions.
2. **Test-Driven Development (Red → Green → Refactor):**
   - Wrote failing Vitest + Supertest integration tests first for Auth (`POST /api/auth/register`, `/login`), Events (`CRUD`, unique `eventCode`, search filters), and Bookings (`book`, `add-seats`, `me`, `cancel`), confirmed each Red failure run, and then implemented the minimal backend code to turn tests Green.
   - Repeated the same Red → Green cycle for the React + Tailwind frontend with React Testing Library.
3. **Debugging & UX Verification:** When a frontend test caught a controlled `<input type="number">` editing issue (clearing the field snapped it back to `1`), updated `EventsView.tsx` to preserve natural keyboard editing before validation. Also used the browser runner to verify live API integration and capture application screenshots.
4. **Commit Discipline & Documentation:** Maintained atomic TDD commits with `Co-authored-by` trailers and preserved raw session logs in `prompts/`.

### Reflection on AI Impact
- **Strengths:** AI dramatically accelerated boilerplate setup (Express wiring, Zod validation schemas, Tailwind card layouts, and comprehensive test matrices) while freeing up focus for critical domain invariants such as SQLite transaction boundaries (`seats_available >= tickets`), price snapshotting, and role-escalation prevention.
- **Where Human Oversight Mattered:** Checking real tool outputs (for example, catching a real controlled-input UX bug surfaced by React Testing Library, verifying `tsc -b` `vite/client` type definitions, and keeping code lean without over-engineered abstractions) remained essential to shipping clean, trustworthy software.

Raw, unedited AI session logs for this assessment are preserved in [`prompts/`](prompts/).
