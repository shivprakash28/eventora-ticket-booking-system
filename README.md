# Eventora

**Discover experiences. Book effortlessly.**

Eventora is a full-stack Event Ticket Booking System engineered with **Test-Driven Development (TDD)**, **concurrency-safe PostgreSQL transactions**, strict **Role-Based Access Control (RBAC)**, and a responsive **React + TypeScript + Tailwind CSS** user experience.

---

## Live Deployment

- **Frontend Application (Vercel)**: https://eventora-ticket-booking-system-fron.vercel.app/
- **Backend REST API (Render)**: https://eventora-ticket-booking-system.onrender.com
- **API Documentation (Swagger / OpenAPI)**: https://eventora-ticket-booking-system.onrender.com/api/docs
- **GitHub Repository**: https://github.com/shivprakash28/eventora-ticket-booking-system

> **Render Free-Tier Cold-Start Notice**: The backend API runs on Render's free tier, which spins down after periods of inactivity. The initial request (or login) after idle time may incur a **30–60+ second cold-start delay** while the service wakes up.

---

## Table of Contents

- [Live Deployment](#live-deployment)
- [Core Features](#core-features)
- [Technology Stack](#technology-stack)
- [Application Screenshots](#application-screenshots)
- [Architecture & Database Schema](#architecture--database-schema)
- [Prerequisites](#prerequisites)
- [Local Setup & Installation](#local-setup--installation)
- [Running the Application](#running-the-application)
- [Testing & Coverage](#testing--coverage)
- [API Documentation (Swagger / OpenAPI)](#api-documentation-swagger--openapi)
- [Production Deployment & Verification (Neon + Render + Vercel)](#production-deployment--verification-neon--render--vercel)
- [Engineering Decisions & Known Limitations](#engineering-decisions--known-limitations)
- [My AI Usage](#my-ai-usage)

---

## Core Features

- **Authentication & RBAC**: JWT authentication (`bcryptjs` password hashing), public registration strictly scoped to `USER` (prevents privilege escalation), dedicated **Admin Login** portal (`/admin/login`) rejecting non-admin roles while preserving backend RBAC, rate-limited auth endpoints, expired token handling, and `USER` / `ADMIN` route guards on both backend and frontend.
- **Event Discovery & Search**: Protected upcoming events feed, category chips across 7 categories (`Music`, `Technology`, `Sports`, `Theatre`, `Comedy`, `Workshops`, `Conferences`), debounced backend search by name and venue, date range & INR price range filters, deterministic sorting, pagination, and URL query synchronization.
- **Concurrency-Safe Booking & Cancellation**:
  - Atomic PostgreSQL transactions with canonical `Event -> Booking` row locking (`SELECT ... FOR UPDATE`) and conditional seat updates (`WHERE "seatsAvailable" >= $tickets AND "dateTime" > NOW() AND "deletedAt" IS NULL`).
  - Server-side `Prisma.Decimal` pricing and price snapshotting (`unitPrice`, `totalPrice`) so later event price updates never alter historical bookings.
  - Owner-only booking cancellation before event start with atomic double-cancellation protection (`WHERE status = 'CONFIRMED'`).
- **Digital Booking Pass**: Printable (`Print / Save as PDF`) ticket pass displaying booking reference, event metadata, ticket count, total booking value, and a display-only reference pattern.
- **Admin Dashboard**: Protected dark-navy sidebar workspace featuring real PostgreSQL analytics (`Total Booking Value`, category donut chart, popular events horizontal bar chart), event CRUD with live discovery card preview, seat capacity additions (`POST /api/events/:id/add-seats`), and compliant deletion protection (`409` if upcoming confirmed bookings exist).

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, TanStack Query v5, React Hook Form, Zod, Lucide React
- **Backend**: Node.js, Express 4, TypeScript, Prisma ORM 6, PostgreSQL 18, JWT (`jsonwebtoken`), `bcryptjs`, Zod, Helmet, CORS, `express-rate-limit`, `swagger-ui-express`
- **Testing & CI**: Vitest, Supertest, React Testing Library, Playwright, GitHub Actions

---

## Application Screenshots

| User Login | Admin Login |
| :---: | :---: |
| ![User Login](docs/screenshots/01-login-desktop.png) | ![Admin Login](docs/screenshots/09-admin-login-desktop.png) |

| Discovery Homepage (Desktop) | Discovery Homepage (Mobile 390px) |
| :---: | :---: |
| ![Home Discovery Desktop](docs/screenshots/02-home-discovery-desktop.png) | ![Home Discovery Mobile](docs/screenshots/02-home-discovery-mobile.png) |

| Event Details & Booking Panel | Booking Confirmation |
| :---: | :---: |
| ![Event Details](docs/screenshots/03-event-details-desktop.png) | ![Booking Confirmed](docs/screenshots/04-booking-confirmed-desktop.png) |

| My Bookings | Printable Digital Pass |
| :---: | :---: |
| ![My Bookings](docs/screenshots/05-my-bookings-desktop.png) | ![Digital Ticket](docs/screenshots/06-digital-ticket-desktop.png) |

| Admin Overview (Live DB Analytics) | Admin Event Management |
| :---: | :---: |
| ![Admin Overview](docs/screenshots/07-admin-overview-desktop.png) | ![Admin Event Management](docs/screenshots/08-admin-events-desktop.png) |

| Create Event & Live Preview | Mobile Admin Console |
| :---: | :---: |
| ![Create Event](docs/screenshots/10-admin-create-event-desktop.png) | ![Mobile Event Management](docs/screenshots/08-admin-events-mobile.png) |

---

## Architecture & Database Schema

### Production Cloud Architecture (Vercel + Render + Neon)

```text
+-----------------------------------+     HTTPS / JSON (JWT)     +------------------------------------------+
|     Frontend SPA (Vercel)         | <------------------------> |        Backend API (Render)              |
| Vite + React 19 + TS + Tailwind   |                            | Node.js + Express + Prisma ORM           |
| vercel.json SPA rewrites          |                            | Helmet, CORS, RateLimit, Zod, Swagger    |
+-----------------------------------+                            +--------------------+---------------------+
                                                                                      |
                                                                       PostgreSQL over TLS (?sslmode=require)
                                                                                      |
                                                                                      v
                                                                 +------------------------------------------+
                                                                 |      Neon Serverless PostgreSQL          |
                                                                 | Schema migrations + Row Locks + CHECKs   |
                                                                 +------------------------------------------+
```

### Local System Architecture

```text
+---------------------------+        HTTPS / JSON (JWT)        +-------------------------------+
|   React SPA (frontend/)   | <------------------------------> |   Express API (backend/)      |
| Vite + TS + Tailwind v4   |                                  | Helmet, CORS, RateLimit, Zod  |
| React Router + TanStack Q |                                  | Controllers -> Services -> DB |
+---------------------------+                                  +---------------+---------------+
                                                                               |
                                                                      Prisma ORM + SQL
                                                                               |
                                                                               v
                                                               +-------------------------------+
                                                               | PostgreSQL 18                 |
                                                               | Row Locks + CHECK Constraints |
                                                               +-------------------------------+
```

### Database Entity Relationships

```text
+------------------+       1:N       +--------------------+       N:1       +------------------+
|       User       | <-------------- |      Booking       | --------------> |      Event       |
+------------------+                 +--------------------+                 +------------------+
| id (UUID, PK)    |                 | id (UUID, PK)      |                 | id (UUID, PK)    |
| name             |                 | bookingReference   | (UNIQUE)        | eventCode (UNIQ) |
| email (UNIQUE)   |                 | userId (FK)        |                 | name             |
| passwordHash     |                 | eventId (FK)       |                 | description      |
| role (USER|ADMIN)|                 | tickets (INT > 0)  |                 | venue            |
| createdAt (UTC)  |                 | unitPrice (DEC)    |                 | category         |
| updatedAt (UTC)  |                 | totalPrice (DEC)   |                 | dateTime (UTC)   |
+------------------+                 | status (CONF|CANC) |                 | ticketPrice (DEC)|
                                     | bookedAt (UTC)     |                 | totalSeats (> 0) |
                                     | cancelledAt (UTC?) |                 | seatsAvailable   |
                                     +--------------------+                 | imageUrl         |
                                                                            | deletedAt (UTC?) |
                                                                            +------------------+
```

See [docs/architecture.md](docs/architecture.md) and [docs/decisions.md](docs/decisions.md) for concurrency, deletion policy, and lock-ordering details.

---

## Prerequisites

- **Node.js** `>= 20` (developed and tested on `v24.16.0`)
- **npm** `>= 10` (developed and tested on `11.13.0`)
- **PostgreSQL** `>= 16` (developed and tested on PostgreSQL `18.6`, or use `docker compose up -d`)

---

## Local Setup & Installation

### 1. Install Dependencies

```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure PostgreSQL Databases (`eventora_dev` & `eventora_test`)

Run the interactive SQL script (prompts for a password for the non-superuser `eventora_app` role):

```bash
psql -h localhost -p 5432 -U postgres -f backend/prisma/setup-local-db.sql
```

*(Alternatively, start the dev PostgreSQL container via `docker compose up -d` and create `eventora_test`.)*

### 3. Configure Environment Variables

Copy the templates and replace placeholder values with your local credentials:

```bash
cp backend/.env.example backend/.env
cp backend/.env.example backend/.env.test
cp frontend/.env.example frontend/.env
```

- `backend/.env`: set `NODE_ENV=development` and point `DATABASE_URL` to `eventora_dev`.
- `backend/.env.test`: set `NODE_ENV=test` and point `DATABASE_URL` to `eventora_test` *(enforced by the `_test` database safeguard in `backend/tests/setup.ts`)*.
- `frontend/.env`: set `VITE_API_BASE_URL=http://localhost:5000/api`.

### 4. Generate Prisma Client, Apply Migrations & Seed

```bash
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:migrate:deploy
npm --prefix backend run prisma:seed
```

To also apply migrations to the test database (`backend/.env.test`):

```bash
node -e "require('dotenv').config({ path: 'backend/.env.test', override: true }); require('child_process').execSync('npx --prefix backend prisma migrate deploy', { stdio: 'inherit' });"
```

The seed script creates 16 Bengaluru events across all 7 categories (including 1 sold-out and 1 past event), 3 sample bookings, a demo user (`SEED_DEMO_EMAIL`, defaulting to `ananya@eventora.local`), and an admin account (`SEED_ADMIN_EMAIL`, defaulting to `admin@eventora.local` in non-production development).

In **production (`NODE_ENV=production`)**:
- `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, and `SEED_DEMO_PASSWORD` are strictly required (no hardcoded fallback passwords).
- Passwords must be at least 12 characters long and include uppercase, lowercase, numeric, and special characters.
- Seeding runs inside a database transaction, never promotes an existing `USER` account to `ADMIN`, and preserves existing users, `seatsAvailable`, event dates, soft-deleted events, and existing bookings across repeated runs.

To seed a production database safely (for example, once after `npx prisma migrate deploy`):

```bash
NODE_ENV=production \
SEED_ADMIN_EMAIL="<production-admin-email>" \
SEED_ADMIN_PASSWORD="<strong-12+-char-admin-password>" \
SEED_DEMO_PASSWORD="<strong-12+-char-demo-password>" \
npm --prefix backend run prisma:seed
```

---

## Running the Application

Start both servers in separate terminals from the repository root:

```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend SPA (http://localhost:5173)
npm run dev:frontend
```

---

## Testing & Coverage

```bash
# Backend typecheck, lint, unit + real PostgreSQL integration & concurrency tests
npm --prefix backend run typecheck
npm --prefix backend run lint
npm --prefix backend test
npm --prefix backend run test:coverage

# Frontend typecheck, lint, Vitest + React Testing Library tests
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend test

# Production builds
npm run build
```

Full observed results, concurrency guarantees, and coverage metrics are recorded in [docs/test-report.md](docs/test-report.md).

---

## API Documentation (Swagger / OpenAPI)

- **Production Swagger UI**: https://eventora-ticket-booking-system.onrender.com/api/docs
- **Production OpenAPI 3.0 JSON**: https://eventora-ticket-booking-system.onrender.com/api/docs.json

When running the backend server locally:

- **Swagger UI**: `http://localhost:5000/api/docs`
- **OpenAPI 3.0 JSON**: `http://localhost:5000/api/docs.json`

---

## Production Deployment & Verification (Neon + Render + Vercel)

Eventora is deployed and live across **Vercel** (frontend), **Render** (backend), and **Neon** (PostgreSQL):

1. **Neon PostgreSQL**:
   - Provisioned a managed Neon PostgreSQL database using TLS (`?sslmode=require`), configured exclusively via `DATABASE_URL` in Render's secret environment settings (never committed to Git).
   - Seeded the production database with **16 sample events**, **3 sample bookings**, the demo user account, and the administrator account via `backend/prisma/seed.ts` (configured with interactive transaction options `{ maxWait: 15000, timeout: 60000 }` to avoid Prisma `P2028` timeouts on serverless Neon latency, and strict idempotency so repeated runs preserve existing users, `seatsAvailable`, event dates, and bookings).
2. **Render Backend** ([render.yaml](render.yaml)):
   - Deployed at https://eventora-ticket-booking-system.onrender.com with `rootDir: backend` and `app.set('trust proxy', 1)` configured in `backend/src/app.ts`.
   - Build Command: `npm ci && npx prisma generate && npm run build`
   - Start Command: `npx prisma migrate deploy && npm start`
   - Secure Production Environment Variables (stored solely in platform secrets; no default fallback secrets are permitted in production):
     - `NODE_ENV=production`
     - `DATABASE_URL=<neon-postgres-connection-string-with-sslmode=require>`
     - `JWT_SECRET=<strong-random-32+-char-secret>`
     - `JWT_EXPIRES_IN=1d`
     - `CORS_ORIGIN=https://eventora-ticket-booking-system-fron.vercel.app`
     - Required one-time production seeding variables: `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_DEMO_PASSWORD` (minimum 12-character strong passwords required, hashed with `bcryptjs` outside the DB transaction; existing normal users are never promoted to `ADMIN`).
   - **Cold-start behavior**: Deployed on Render's free tier; idle periods trigger instance spin-down, causing an initial 30–60+ second delay on the first request after inactivity.
3. **Vercel Frontend** ([frontend/vercel.json](frontend/vercel.json)):
   - Deployed at https://eventora-ticket-booking-system-fron.vercel.app/ with **Root Directory** set to `frontend`.
   - Framework Preset: `Vite`, Build Command: `npm run build`, Output Directory: `dist`.
   - Environment Variable: `VITE_API_BASE_URL=https://eventora-ticket-booking-system.onrender.com/api`.
   - `frontend/vercel.json` includes SPA rewrites so client routes resolve cleanly on refresh.

### Manual Production Verification Summary

Live end-to-end manual testing in production (Vercel + Render + Neon) verified:
- User login and authenticated upcoming event listing across the 16 seeded events
- Ticket booking confirmation, booking cancellation, and accurate ticket availability restoration
- Dedicated Admin Login (`/admin/login`), Admin Overview dashboard, and Event CRUD operations

*(For automated test metrics—distinguishing the newly verified **51 backend tests** on `seed.ts` hardening from the earlier **15 frontend tests**, **1 Playwright E2E suite**, and **95.89% V8 backend coverage** run—see [docs/test-report.md](docs/test-report.md).)*

---

## Engineering Decisions & Known Limitations

- **Monetary Precision**: All prices and totals are stored as PostgreSQL `DECIMAL(12, 2)` and computed via `Prisma.Decimal` (`backend/src/utils/money.ts`) to eliminate floating-point drift.
- **Safe Event Deletion Policy**: `DELETE /api/events/:id` prevents deleting upcoming events that have active `CONFIRMED` bookings (`409 EVENT_HAS_ACTIVE_BOOKINGS`) so administrative deletion never bypasses owner-only cancellation rules, while soft-deleting eligible events (`deletedAt`) and preserving booking history (`ON DELETE RESTRICT`).
- **Deadlock-Free Lock Ordering**: Booking, cancellation, and event deletion acquire `FOR UPDATE` row locks strictly in canonical `Event -> Booking` order.
- **Token Storage Tradeoff**: JWTs are stored in browser `localStorage` to support cross-origin Vercel + Render deployment without third-party cookie restrictions, mitigated via React XSS escaping, Zod validation, and Helmet headers.
- **Scope Limitations**: No payment gateway or admission QR scanner is implemented; booking values represent reservation totals rather than processed payments, and the digital ticket pattern is display-only.
- **Render Free-Tier Cold Starts**: The Render backend free tier sleeps after inactivity, resulting in a 30–60+ second cold-start delay on the initial request after idle time.
- **Dependency Vulnerabilities (`npm` build advisory)**: During the Render production build, `npm` reported **12 dependency vulnerabilities**. Their production impact has not yet been assessed.

---

## My AI Usage

I used **ChatGPT** and **Google Antigravity** to develop Eventora.

- **ChatGPT**: Helped me understand the assessment requirements, choose the technology stack, plan the architecture, divide the project into milestones, prepare implementation prompts, and review the development reports.
- **Google Antigravity**: Helped me implement the application, write tests, configure PostgreSQL, debug errors, develop the frontend, and verify the application.

### Workflow & Reflections

I followed a milestone-based development approach rather than generating the entire project at once.

One important example of AI-assisted review was identifying that the original event deletion policy could conflict with the assessment's booking cancellation rules. The implementation was subsequently corrected.

This project introduced me to practical software engineering concepts such as test-driven development, database transactions, concurrency control, role-based authorization, and automated testing.

I understand that using AI does not remove my responsibility to understand the implementation and verify its correctness.

Raw, unedited AI conversation histories are preserved in [`prompts/`](prompts/README.md).
