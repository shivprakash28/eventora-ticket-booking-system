# Eventora — Requirement Traceability Checklist

Primary source of truth: **Incubyte Assessment PDF ("TDD Kata: Event Ticket Booking System")**, supplemented by project architecture and engineering standards.

## 1. Backend API Endpoints

| ID | Requirement | Role / Access | Planned Route / Artifact | Verification Plan |
| :--- | :--- | :--- | :--- | :--- |
| API-01 | Register a new user (always `USER` role; reject privilege escalation) | Public | `POST /api/auth/register` | Unit + Integration tests (`auth.test.ts`) |
| API-02 | Log in and issue JWT | Public | `POST /api/auth/login` | Unit + Integration tests (`auth.test.ts`) |
| API-03 | Add a new event | Admin only | `POST /api/events` | Integration tests (`events.test.ts`) |
| API-04 | List all upcoming (non-deleted, `dateTime > now`) events | Authenticated | `GET /api/events` | Integration tests (`events.test.ts`) |
| API-05 | Search/filter events by name, venue, category, date range, price range | Authenticated | `GET /api/events/search` | Integration tests (`events.test.ts`) |
| API-06 | Update an event's details | Admin only | `PUT /api/events/:id` | Integration tests (`events.test.ts`) |
| API-07 | Delete an event safely while preserving booking history | Admin only | `DELETE /api/events/:id` | Integration tests (`events.test.ts`) |
| API-08 | Book tickets for an event (`{ "tickets": N }`) | Authenticated | `POST /api/events/:id/book` | Integration + Concurrency tests (`bookings.test.ts`) |
| API-09 | Add seats to an event (`{ "seats": N }`) | Admin only | `POST /api/events/:id/add-seats` | Integration tests (`events.test.ts`) |
| API-10 | View logged-in user's bookings | Authenticated | `GET /api/bookings/me` | Integration tests (`bookings.test.ts`) |
| API-11 | Cancel a booking (booking owner only, before event starts) | Booking owner | `POST /api/bookings/:id/cancel` | Integration + Concurrency tests (`bookings.test.ts`) |
| API-12 | Supporting endpoints (`GET /api/events/:id`, `GET /api/auth/me`, `GET /api/health`, `GET /api/admin/analytics`, Swagger `/api/docs`) | Varied | `backend/src/routes/` | Integration tests + OpenAPI spec |

## 2. Mandatory Business Rules

| ID | Business Rule | Enforcement Layer | Verification Plan |
| :--- | :--- | :--- | :--- |
| BR-01 | Unique `eventCode` on create and update; reject duplicates with `409 Conflict` | Prisma `@unique` + Service check | Integration tests |
| BR-02 | Ticket count must be positive integer (`>= 1`) and `<= seatsAvailable`; invalid requests leave `seatsAvailable` unchanged | Zod schema + Atomic SQL `WHERE "seatsAvailable" >= $tickets` + DB `CHECK` constraint | Unit + Integration tests |
| BR-03 | Past or already-started events cannot be booked (`dateTime <= now` rejected) | Service validation inside transaction | Integration tests |
| BR-04 | Booking stores user, event, tickets, unit price snapshot, total price (`unitPrice * tickets`), timestamp, `CONFIRMED` status, unique `bookingReference` | Prisma transaction + `DECIMAL(12,2)` exact math | Integration tests |
| BR-05 | Cancellation allowed only by booking owner and only before `event.dateTime` | Service ownership + timestamp check inside transaction | Integration tests |
| BR-06 | Cancellation sets status to `CANCELLED`, sets `cancelledAt`, restores tickets atomically, prevents double cancellation | Atomic conditional `UPDATE "Booking" ... WHERE id = $1 AND status = 'CONFIRMED'` | Integration + Concurrency tests |
| BR-07 | Seat addition requires positive integer; updates both `totalSeats` and `seatsAvailable`; admin edits cannot reduce `totalSeats` below booked seats | Service validation + Transaction | Integration tests |
| BR-08 | Concurrency-safe booking: two simultaneous requests for last seats allow only one winner; `seatsAvailable` never goes negative | Row-level locking / atomic conditional update + DB `CHECK ("seatsAvailable" >= 0)` | Real PostgreSQL `Promise.all` concurrency tests |

## 3. Security & Reliability

| ID | Requirement | Implementation | Verification Plan |
| :--- | :--- | :--- | :--- |
| SEC-01 | Password hashing (`bcryptjs`) and never returning `passwordHash` | Auth service + safe response DTOs | Unit + Integration tests |
| SEC-02 | JWT verification, expiry handling, and role-based access (`USER`, `ADMIN`) | `authenticate` & `requireRole` middleware | Integration tests (missing, invalid, expired, forbidden JWT) |
| SEC-03 | Public registration ignores/rejects `role: "ADMIN"` | Strict Zod schema + hardcoded `USER` role | Integration test |
| SEC-04 | Security headers (`helmet`), CORS allowlist, auth rate limiting, input validation, centralized error handler (no stack traces in production) | Express middleware stack | Integration + Manual review |
| SEC-05 | No secrets in Git; test DB isolation guard (`NODE_ENV=test` + `_test` DB check) | `.gitignore`, `.env.example`, `testDbGuard` | Config check + CI |

## 4. Frontend Application (React + Tailwind + TypeScript)

| ID | Requirement | Implementation | Verification Plan |
| :--- | :--- | :--- | :--- |
| FE-01 | User registration & login forms with validation, password visibility toggle, loading & error states | `pages/LoginPage.tsx`, `pages/RegisterPage.tsx` | RTL component tests + Playwright E2E |
| FE-02 | Homepage/dashboard displaying upcoming events with cards, availability progress, INR pricing | `pages/EventsPage.tsx`, `components/EventCard.tsx` | RTL component tests + Playwright E2E |
| FE-03 | Search & filter by name, venue, category, date range, price range + sorting via backend `/api/events/search` | `features/events/` | RTL + E2E |
| FE-04 | Event details & booking flow with quantity selector, dynamic total, disabled state for sold-out/started events | `pages/EventDetailsPage.tsx`, `components/BookingModal.tsx` | RTL + E2E |
| FE-05 | My Bookings page with Upcoming/Cancelled/Past views and conditional Cancel button + confirmation dialog | `pages/MyBookingsPage.tsx` | RTL + E2E |
| FE-06 | Admin dashboard UI to add, update, delete events, and add seats | `pages/AdminDashboardPage.tsx` | RTL + E2E |
| FE-07 | Responsive desktop/tablet/mobile layout, accessible controls, toast feedback, error boundary | Shared layout + UI primitives | Manual viewport verification + E2E |

## 5. Process, TDD, AI Transparency & Submission Deliverables

| ID | Requirement | Implementation / Deliverable | Status |
| :--- | :--- | :--- | :--- |
| PROC-01 | Fresh Git repository dated after assessment receipt | `D:\Event_Ticket\.git` (`main`) | Done in M1 |
| PROC-02 | Genuine Red-Green-Refactor commit history | Separate `test(...)` (RED), `feat(...)` (GREEN), `refactor(...)` commits | Ongoing M2–M6 |
| PROC-03 | AI co-author trailer with two empty lines before `Co-authored-by:` on AI-assisted commits | Verified on every commit | Ongoing |
| PROC-04 | Raw, unedited AI conversation history in `prompts/` | Exported/copied `.jsonl`/`.md` transcripts in `prompts/` | Prepared in M1, finalized in M8 |
| PROC-05 | Comprehensive `README.md` including mandatory `## My AI Usage` section & screenshots | `README.md`, `docs/screenshots/` | M8 |
| PROC-06 | Actual test execution report | `docs/test-report.md` | M7–M8 |
| PROC-07 | Assessment PDF & `.bundle` excluded from repo | `.gitignore` (`*.pdf`, `*.bundle`) | Done in M1 |
