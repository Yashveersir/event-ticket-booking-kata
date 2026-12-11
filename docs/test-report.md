# Test and verification report

Date: 2026-12-11
Verdict: PASS (33/33 automated tests passing, 0 skipped; TypeScript and Vite builds clean)

## Backend test suite and coverage

Executed with `npm --prefix backend run test:coverage` against temporary file-backed SQLite databases in `os.tmpdir()`.

Test files: 4 passed (28 tests total):
- `tests/app.test.ts` (2 passed): static SPA asset serving and client-route fallback without shadowing `/api/*`, plus `seedIfEmpty` startup seeding guard.
- `tests/auth.test.ts` (11 passed): registration, role-escalation guard, duplicate email 409, invalid input 400, login JWT, wrong credentials 401, missing/empty/invalid token 401, deleted-user token 401, malformed JSON 400, unknown API route JSON 404.
- `tests/events.test.ts` (8 passed): admin event creation, non-admin 403 guard, duplicate `eventCode` 409, upcoming-only chronological listing, search filters (name, venue, category, date range, price range), literal LIKE wildcard escaping, update with `eventCode` conflict check, delete event.
- `tests/bookings.test.ts` (7 passed): transactional ticket booking and `totalPrice` snapshot, invalid and over-capacity ticket counts leaving seats unchanged, past-event rejection, concurrent race protection without overselling, admin `add-seats` and 403 guard, user-scoped `GET /api/bookings/me`, owner-only cancellation with seat restoration, double-cancel 409, and started-event cancellation rejection.

```text
File               | % Stmts | % Branch | % Funcs | % Lines
-------------------|---------|----------|---------|--------
All files          |   95.24 |    86.48 |     100 |   95.24
src/app.ts         |     100 |      100 |     100 |     100
src/errors.ts        |   85.71 |    68.75 |     100 |   85.71
src/db/database.ts |     100 |      100 |     100 |   100
src/middleware     |   83.33 |    83.33 |     100 |   83.33
src/repositories   |   95.81 |    86.15 |     100 |   95.81
src/routes         |   96.59 |    90.62 |     100 |   96.59
src/services       |   95.34 |    88.46 |     100 |   95.34
```

## Frontend test suite

Executed with `npm --prefix frontend test` using Vitest and React Testing Library (`jsdom`).

Test files: 1 passed (`tests/App.test.tsx`, 5 tests):
- Unauthenticated login and registration flow
- Disabled Book buttons on sold-out and already-started events, plus checkout drawer booking flow
- My Bookings list and ticket cancellation
- Admin role-gated console and event creation
- Graceful recovery when `localStorage` contains invalid JSON

## Production builds

- `npm --prefix backend run build` (`tsc -p tsconfig.json`) exited 0.
- `npm --prefix frontend run build` (`tsc -b && vite build`) exited 0.

## Browser end-to-end verification

Verified on `http://localhost:5173` against the Express API on `http://localhost:4000` with zero console errors and zero failed network requests across login, event search, slide-over ticket booking, booking cancellation with seat restoration, and admin seat additions.
