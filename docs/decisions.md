# Architectural Decision Records (ADR)

## ADR-001: Monetary Representation (`DECIMAL(12, 2)` in PostgreSQL + Exact Decimal Arithmetic)
- **Context**: Money calculations in JavaScript using IEEE-754 `number` can suffer from floating-point rounding drift. The assessment requires INR ticket prices and exact `totalPrice = ticketPrice * tickets`.
- **Decision**: Store `Event.ticketPrice`, `Booking.unitPrice`, and `Booking.totalPrice` as PostgreSQL `DECIMAL(12, 2)` via Prisma `Decimal`, and compute `totalPrice` with `Prisma.Decimal.mul(tickets)` (or integer paise multiplication before formatting).
- **Rationale**: Keeps API payloads intuitive in INR (`499`, `499.50`) while preventing floating-point errors in both database storage and business logic.

## ADR-002: Safe Event Deletion Policy (Soft Delete + Active-Booking Guard + `ON DELETE RESTRICT`)
- **Context**: Admins must be able to delete events via `DELETE /api/events/:id`, while existing `Booking` records must preserve historical booking data (`unitPrice`, `totalPrice`, event name, venue, date) and only the booking owner is permitted to cancel a booking before the event starts.
- **Decision**:
  1. Enforce `ON DELETE RESTRICT` on `Booking.eventId -> Event.id` at the database level so historical event rows referenced by bookings are never silently cascaded away.
  2. In `DELETE /api/events/:id`, acquire a row lock (`FOR UPDATE`) on `Event` and reject deletion with `409 EVENT_HAS_ACTIVE_BOOKINGS` if the event is upcoming (`dateTime > NOW()`) and still has active `CONFIRMED` bookings. This ensures administrative deletion never silently overrides or cancels user-owned tickets.
  3. When eligible (no active upcoming `CONFIRMED` bookings), soft-delete the event by setting `Event.deletedAt = NOW()`.
  4. Exclude soft-deleted events (`deletedAt IS NULL`) from `GET /api/events`, `GET /api/events/search`, `GET /api/events/:id`, and `POST /api/events/:id/book`, while `GET /api/bookings/me` continues returning historical booking records with `event.isDeleted: true`.
- **Rationale**: Respects booking-owner cancellation exclusivity, prevents dangling upcoming confirmed tickets on deleted events, and preserves 100% of booking history.

## ADR-006: Canonical Lock Ordering (`Event` -> `Booking`)
- **Context**: Concurrent booking, cancellation, and event deletion transactions touch both `"Event"` and `"Booking"` tables. Locking them in opposite orders (`Booking -> Event` vs `Event -> Booking`) risks PostgreSQL deadlocks (`40P01`).
- **Decision**: Every multi-table transaction (`bookTicketsTransaction`, `cancelBookingTransaction`, `softDeleteEvent`) acquires `FOR UPDATE` row locks strictly in canonical **`Event` -> `Booking`** order.
- **Rationale**: Eliminates circular wait conditions across concurrent requests.

## ADR-003: Password Hashing (`bcryptjs`) for Node.js v24 Compatibility
- **Context**: The environment runs Node.js `v24.16.0` on Windows, where native C++ addons like `bcrypt` may fail without matching MSVC/node-gyp prebuilds.
- **Decision**: Use `bcryptjs` (pure JS bcrypt implementation with standard cost factor 10–12) for password hashing.
- **Rationale**: Produces standard bcrypt hashes (`$2b$`/`$2a$`) with identical security properties and zero native build fragility across Windows, Linux CI, and Render.

## ADR-004: Dedicated Non-Superuser PostgreSQL Role & Test Database Safeguard
- **Context**: Local PostgreSQL 18 hosts both `eventora_dev` and `eventora_test`. Tests wipe/reset tables between integration runs.
- **Decision**:
  - Use a dedicated non-superuser role `eventora_app` owning `eventora_dev` and `eventora_test` (with `CREATEDB` only if Prisma shadow DB is needed, or explicit test setup).
  - Enforce a runtime guard in backend test helpers that aborts immediately unless `NODE_ENV === 'test'` and the `DATABASE_URL` database name ends with `_test`.
- **Rationale**: Follows least-privilege database practice and guarantees automated tests can never wipe `eventora_dev` or a production database.

## ADR-005: JWT Storage in SPA (`localStorage` + Short Expiry)
- **Context**: The SPA communicates with a separate REST API (potentially hosted across origins on Vercel + Render).
- **Decision**: Issue signed JWTs (`Authorization: Bearer <token>`) with explicit expiration (`JWT_EXPIRES_IN=1d`) and store the token in browser storage with automatic logout on `401` expiry.
- **Tradeoff**: `localStorage` simplifies cross-origin deployment (Vercel + Render) without third-party cookie restrictions, at the cost of XSS exposure if untrusted HTML were rendered. We mitigate XSS via React's default output escaping, strict Zod input validation, `helmet` headers, and zero `dangerouslySetInnerHTML`.
