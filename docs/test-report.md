# Eventora — Test Execution Report

- **Report Updated**: 2026-12-13 (IST)
- **Database Engine**: PostgreSQL 18.6 locally (`eventora_test` for integration tests; `eventora_dev` for live E2E) & Neon Serverless PostgreSQL (production)
- **Node.js / npm**: `v24.16.0` / `11.13.0`

---

## 1. Automated Verification Summary (Distinguishing Verification Runs)

### 1A. Newly Verified Backend Suite (Production Seeding Hardening)

Run locally after implementing production seed validations, non-promotion guards, and transactional idempotency (`backend/prisma/seed.ts` + `backend/tests/integration/seed.test.ts`), and **prior to** adding `{ maxWait: 15000, timeout: 60000 }` transaction timeout options to `backend/prisma/seed.ts`:

| Suite / Check | Command | Passed | Failed | Duration | Status |
| :--- | :--- | :---: | :---: | :---: | :--- |
| Backend Unit & Integration | `npm --prefix backend test` | **51** (9 files) | 0 | 15.77s | Passed |
| Backend Typecheck | `npm --prefix backend run typecheck` | — | 0 | — | Passed |
| Backend Lint | `npm --prefix backend run lint` + `eslint -c backend/eslint.config.mjs backend/prisma/seed.ts` | — | 0 | — | Passed |
| Backend Production Build | `npm --prefix backend run build` | — | 0 | — | Passed |

*(Note: After adding `{ maxWait: 15000, timeout: 60000 }` to `prismaClient.$transaction` in `backend/prisma/seed.ts` to resolve Prisma `P2028` on Neon, the updated script was executed cleanly against production Neon to seed 16 events; local automated tests were not re-run after that 3-line timeout adjustment.)*

### 1B. Earlier Verified Frontend, E2E & Coverage Results

Run prior to the `backend/prisma/seed.ts` production-seeding updates (the frontend, E2E tests, and core API/service code remained unchanged afterwards):

| Suite / Check | Command | Passed | Failed | Duration | Status |
| :--- | :--- | :---: | :---: | :---: | :--- |
| Core Backend Unit & Integration | `npm run test:backend` | **42** (8 files) | 0 | 9.98s | Passed |
| Frontend Component & UI Tests | `npm run test:frontend` | **15** (5 files) | 0 | 4.99s | Passed |
| Workspace Lint (Backend + Frontend) | `npm run lint` | — | 0 | — | Passed |
| Workspace Typecheck (Backend + Frontend) | `npm run typecheck` | — | 0 | — | Passed |
| Production Builds (Backend + Frontend) | `npm run build` | — | 0 | 3.55s (FE) | Passed |
| Playwright Full-Stack E2E | `node .../run-e2e.cjs` (`playwright test`) | **1** (1 file) | 0 | 8.8s | Passed |

*(Earlier V8 backend coverage measurement across the 42 core backend tests: **95.89% Statements / 95.89% Lines / 100% Functions / 80.42% Branches**; V8 coverage has not yet been re-measured after adding the 9 tests in `tests/integration/seed.test.ts`.)*

---

## 2. Backend Unit & Real PostgreSQL Integration Breakdown (`51/51`)

1. **`tests/unit/health.test.ts` (2 tests)**: `/api/health` 200 OK and unknown route 404 JSON envelope.
2. **`tests/unit/testDbGuard.test.ts` (2 tests)**: `assertTestDatabaseUrl` permits `*_test` DBs and blocks dev/prod DB names.
3. **`tests/unit/auth.service.test.ts` (4 tests)**: `bcryptjs` hashing/verification, JWT signing/decoding, expired & tampered JWT rejection.
4. **`tests/unit/money.test.ts` (1 test)**: Exact `Prisma.Decimal` multiplication without IEEE-754 float drift (`19.99 * 3 = 59.97`, `0.1 * 3 = 0.30`).
5. **`tests/integration/auth.test.ts` (9 tests)**: Registration, case-insensitive duplicate email rejection (`409`), invalid/weak input rejection (`400`), `role=ADMIN` privilege escalation prevention, login, wrong credentials (`401`), `/api/auth/me`, missing/invalid/expired JWT (`401`), and `USER` vs `ADMIN` RBAC (`403` vs `200`).
6. **`tests/integration/events.test.ts` (11 tests)**: Admin event creation with server-derived `seatsAvailable`, role enforcement, duplicate `eventCode` on create/update (`409`), invalid data (`400`), upcoming event filtering (excluding past & soft-deleted), `/api/events/:id`, search filters (`name`, `venue`, `category`, date range, price range, combined, invalid range rejection), capacity protection against over-booked reductions (`409 INVALID_CAPACITY`), soft-delete preserving historical bookings, and atomic seat addition.
7. **`tests/integration/bookings.test.ts` (11 tests)**: Booking persistence & server-side total calculation, mass-assignment rejection, invalid ticket quantity validation (`0`, negative, decimal, string, null), insufficient seats / sold-out (`409`), past (`400`), deleted/missing (`404`), unauthenticated (`401`), historical unit/total price snapshot preservation after admin price update, transaction rollback on DB failure, **simultaneous last-2-seats booking concurrency test (`Promise.all` -> `[201, 409]`, `seatsAvailable === 0`)**, owner cancellation & seat restoration, non-owner cancellation (`403`), past-event cancellation (`400`), duplicate cancellation (`409`), cancellation rollback, **simultaneous double-cancellation concurrency test (`Promise.all` -> `[200, 409]`, seats restored once)**, and compliant event-deletion policy (`409 EVENT_HAS_ACTIVE_BOOKINGS` while upcoming confirmed bookings exist).
8. **`tests/integration/admin.test.ts` (2 tests)**: `/api/docs.json` OpenAPI 3.0 schema delivery and `/api/admin/analytics` + `/api/admin/events` role protection & real DB aggregations.
9. **`tests/integration/seed.test.ts` (9 tests)**: Requires `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, and `SEED_DEMO_PASSWORD` in `NODE_ENV=production`; rejects weak or default dev passwords; rejects matching admin/demo emails; verifies bcrypt password hashing and seeding of 16 events and 3 sample bookings; preserves existing `seatsAvailable`, `dateTime`, soft-deletes, existing `ADMIN` accounts, and existing bookings across repeated production runs; refuses to promote an existing normal `USER` to `ADMIN`; verifies full transaction rollback on mid-seed failure; and preserves local development seeding defaults.

---

## 3. Frontend Unit & Component Tests (`15/15`)

1. **`src/tests/App.test.tsx` (1 test)**: Root application render with Eventora brand & hero headline.
2. **`src/tests/auth.test.tsx` (4 tests)**: Login form validation, backend `401` error alert, successful login navigation, registration confirm-password validation, `ProtectedRoute` redirect, and `AdminRoute` non-admin restriction.
3. **`src/tests/adminLogin.test.tsx` (4 tests)**: Navigation from User Login to `/admin/login` and back to `/login`, successful `ADMIN` authentication navigating to `/admin`, invalid credential error handling, and rejection of normal `USER` accounts with immediate token cleanup.
4. **`src/tests/eventsAndBooking.test.tsx` (3 tests)**: Event card rendering, disabled sold-out button, backend search/category filter invocation, empty search state, quantity `+`/`-` bounds, preview INR calculation, `409` conflict recovery, successful booking confirmation, conditional Cancel button visibility, and cancellation confirmation modal.
5. **`src/tests/admin.test.tsx` (3 tests)**: Real analytics rendering (`Total Booking Value`), `AddSeatsModal` resulting capacity preview & submission, `DeleteEventModal` active-booking `409` policy error handling, and `AdminEventFormPage` validation.

---

## 4. End-to-End Browser Verification (`e2e/tests/eventora.spec.ts`)

Executed against the live Express API (`:5000`), PostgreSQL 18 (`eventora_dev`), and frontend (`:5173`) in headless Chrome:

- Verified complete normal-user flow: registration -> discovery -> category filtering -> event details -> booking 2 tickets -> digital ticket modal -> My Bookings -> cancellation -> verified restored seat count on event page -> verified `/admin` blocked for normal user.
- Verified Admin Login flow: User Login -> `Admin Login` -> `/admin/login` -> normal `USER` rejected with authorization alert -> `ADMIN` authenticated -> redirected to `/admin`.
- Verified complete admin console flow: Admin Overview analytics (KPI cards, category donut chart, popular events horizontal bar chart) -> Event Management table -> Create Event with Live Preview -> Edit Event -> Add 25 Seats -> Delete eligible event.
- Verified zero horizontal overflow (`scrollWidth <= innerWidth + 1`) across `360px`, `390px`, `768px`, `1024px`, and `1440px` viewports.
- Verified **0 browser console errors**, **0 uncaught page errors**, and **0 failed asset requests**.

---

## 5. Manual Production Verification (Vercel + Render + Neon)

Live deployment verification executed manually against:
- **Frontend**: `https://eventora-ticket-booking-system-fron.vercel.app/`
- **Backend**: `https://eventora-ticket-booking-system.onrender.com`
- **Swagger UI**: `https://eventora-ticket-booking-system.onrender.com/api/docs`
- **Database**: Neon Serverless PostgreSQL (seeded with 16 sample events)

Manually verified flows in production:
- User login and upcoming event listing across the 16 seeded production events
- Ticket booking confirmation, booking cancellation, and ticket availability restoration
- Dedicated Admin Login (`/admin/login`), Admin Overview dashboard, and Event CRUD operations

---

## 6. Known Unresolved Issues

- **Dependency vulnerabilities during Render build**: `npm` reported **12 dependency vulnerabilities** during the Render production build; their production impact has not yet been assessed.
- **Render free-tier cold start**: Idle periods cause the Render free-tier backend service to spin down, introducing a 30–60+ second delay on the initial request after inactivity.
- **Vite main bundle size advisory**: `vite build` reports `dist/assets/index-*.js` at `525.57 kB` (`152.66 kB` gzipped), slightly above Vite's default `500 kB` advisory threshold; route-level code splitting (`React.lazy`) can split this chunk if desired.
