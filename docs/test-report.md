# Eventora — Test Execution Report

- **Execution Date**: 2026-12-12 (IST)
- **Database Engine**: PostgreSQL 18.6 (`eventora_test` for integration tests; `eventora_dev` for live E2E)
- **Node.js / npm**: `v24.16.0` / `11.13.0`

---

## 1. Summary of Executed Commands & Results

| Suite / Check | Command | Passed | Failed | Duration | Status |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Backend Typecheck | `npm --prefix backend run typecheck` | — | 0 | — | Passed |
| Backend Lint | `npm --prefix backend run lint` | — | 0 | — | Passed |
| Backend Unit & Integration + Coverage | `npm --prefix backend run test:coverage` | **42** (8 files) | 0 | 17.56s | Passed |
| Backend Build | `npm --prefix backend run build` | — | 0 | — | Passed |
| Frontend Typecheck | `npm --prefix frontend run typecheck` | — | 0 | — | Passed |
| Frontend Lint | `npm --prefix frontend run lint` | — | 0 | — | Passed |
| Frontend Component & UI Tests | `npm --prefix frontend test` | **11** (4 files) | 0 | 21.49s | Passed |
| Frontend Production Build | `npm --prefix frontend run build` | — | 0 | 8.57s | Passed |
| Playwright Full-Stack E2E | `node .../run-e2e.cjs` (`playwright test`) | **1** (1 file) | 0 | 7.7s | Passed |

---

## 2. Backend Coverage Report (Vitest + V8)

Measured via `npm --prefix backend run test:coverage`:

| Scope | % Statements | % Branch | % Functions | % Lines |
| :--- | :---: | :---: | :---: | :---: |
| **All Backend Source Files** | **95.89%** | **80.42%** | **100%** | **95.89%** |
| `src/app.ts` | 100% | 80% | 100% | 100% |
| `src/controllers/*` | 89.33% | 84% | 100% | 89.33% |
| `src/middleware/*` | 91% | 85.29% | 100% | 91% |
| `src/repositories/*` | 96.83% | 75.9% | 100% | 96.83% |
| `src/routes/*` | 100% | 64.28% | 100% | 100% |
| `src/services/*` | 86.73% | 82.85% | 100% | 86.73% |
| `src/utils/*` | 95.91% | 88.23% | 100% | 95.91% |
| `src/validators/*` | 100% | 100% | 100% | 100% |

---

## 3. Backend Unit & Real PostgreSQL Integration Breakdown (`42/42`)

1. **`tests/unit/health.test.ts` (2 tests)**: `/api/health` 200 OK and unknown route 404 JSON envelope.
2. **`tests/unit/testDbGuard.test.ts` (2 tests)**: `assertTestDatabaseUrl` permits `*_test` DBs and blocks dev/prod DB names.
3. **`tests/unit/auth.service.test.ts` (4 tests)**: `bcryptjs` hashing/verification, JWT signing/decoding, expired & tampered JWT rejection.
4. **`tests/unit/money.test.ts` (1 test)**: Exact `Prisma.Decimal` multiplication without IEEE-754 float drift (`19.99 * 3 = 59.97`, `0.1 * 3 = 0.30`).
5. **`tests/integration/auth.test.ts` (9 tests)**: Registration, case-insensitive duplicate email rejection (`409`), invalid/weak input rejection (`400`), `role=ADMIN` privilege escalation prevention, login, wrong credentials (`401`), `/api/auth/me`, missing/invalid/expired JWT (`401`), and `USER` vs `ADMIN` RBAC (`403` vs `200`).
6. **`tests/integration/events.test.ts` (11 tests)**: Admin event creation with server-derived `seatsAvailable`, role enforcement, duplicate `eventCode` on create/update (`409`), invalid data (`400`), upcoming event filtering (excluding past & soft-deleted), `/api/events/:id`, search filters (`name`, `venue`, `category`, date range, price range, combined, invalid range rejection), capacity protection against over-booked reductions (`409 INVALID_CAPACITY`), soft-delete preserving historical bookings, and atomic seat addition.
7. **`tests/integration/bookings.test.ts` (11 tests)**: Booking persistence & server-side total calculation, mass-assignment rejection, invalid ticket quantity validation (`0`, negative, decimal, string, null), insufficient seats / sold-out (`409`), past (`400`), deleted/missing (`404`), unauthenticated (`401`), historical unit/total price snapshot preservation after admin price update, transaction rollback on DB failure, **simultaneous last-2-seats booking concurrency test (`Promise.all` -> `[201, 409]`, `seatsAvailable === 0`)**, owner cancellation & seat restoration, non-owner cancellation (`403`), past-event cancellation (`400`), duplicate cancellation (`409`), cancellation rollback, **simultaneous double-cancellation concurrency test (`Promise.all` -> `[200, 409]`, seats restored once)**, and compliant event-deletion policy (`409 EVENT_HAS_ACTIVE_BOOKINGS` while upcoming confirmed bookings exist).
8. **`tests/integration/admin.test.ts` (2 tests)**: `/api/docs.json` OpenAPI 3.0 schema delivery and `/api/admin/analytics` + `/api/admin/events` role protection & real DB aggregations.

---

## 4. Frontend Unit & Component Tests (`11/11`)

1. **`src/tests/App.test.tsx` (1 test)**: Root application render with Eventora brand & hero headline.
2. **`src/tests/auth.test.tsx` (4 tests)**: Login form validation, backend `401` error alert, successful login navigation, registration confirm-password validation, `ProtectedRoute` redirect, and `AdminRoute` non-admin restriction.
3. **`src/tests/eventsAndBooking.test.tsx` (3 tests)**: Event card rendering, disabled sold-out button, backend search/category filter invocation, empty search state, quantity `+`/`-` bounds, preview INR calculation, `409` conflict recovery, successful booking confirmation, conditional Cancel button visibility, and cancellation confirmation modal.
4. **`src/tests/admin.test.tsx` (3 tests)**: Real analytics rendering (`Total Booking Value`), `AddSeatsModal` resulting capacity preview & submission, `DeleteEventModal` active-booking `409` policy error handling, and `AdminEventFormPage` validation.

---

## 5. End-to-End Browser Verification (`e2e/tests/eventora.spec.ts`)

Executed against the live compiled Express API (`dist/server.js`), seeded PostgreSQL 18 (`eventora_dev`), and Vite production preview (`http://localhost:5173`) in headless Chrome:

- Verified complete normal-user flow: registration -> discovery -> category filtering -> event details -> booking 2 tickets -> digital ticket modal -> My Bookings -> cancellation -> verified restored seat count on event page -> verified `/admin` blocked for normal user.
- Verified complete admin flow: login -> Admin Overview analytics -> Event Management table -> Create Event -> Edit Event -> Add 25 Seats -> Delete eligible event.
- Verified zero horizontal overflow (`scrollWidth <= innerWidth + 1`) across `360px`, `390px`, `768px`, `1024px`, and `1440px` viewports.
- Verified **0 browser console errors**, **0 uncaught page errors**, and **0 failed asset requests**.

---

## 6. Known Unresolved Issues

- **Vite main bundle size advisory**: `vite build` reports `dist/assets/index-*.js` at `503.82 kB` (`147.53 kB` gzipped), slightly above Vite's default `500 kB` warning threshold; route-level lazy loading can split this chunk if needed.
- **No external production deployment executed yet**: Deployment configs (`render.yaml`, `frontend/vercel.json`) and CI (`.github/workflows/ci.yml`) are ready and verified locally, awaiting live account credentials/GitHub remote push.
