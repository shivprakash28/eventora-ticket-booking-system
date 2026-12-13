# Eventora — System Architecture

## 1. High-Level Overview

Eventora is a full-stack Event Ticket Booking System built as a modular monorepo with a strict separation between the React SPA (`frontend/`), the RESTful API (`backend/`), and end-to-end verification (`e2e/`).

### Production Cloud Topology (`Vercel` + `Render` + `Neon`)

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

### Local Development Topology

```text
+---------------------------+        HTTPS / JSON (JWT)        +-------------------------------+
|   React SPA (frontend/)   | <------------------------------> |   Express API (backend/)      |
| Vite + TS + Tailwind      |                                  | Helmet, CORS, RateLimit, Zod  |
| React Router + TanStack Q |                                  | Controllers -> Services -> DB |
+---------------------------+                                  +---------------+---------------+
                                                                               |
                                                                      Prisma ORM + SQL
                                                                               |
                                                                               v
                                                               +-------------------------------+
                                                               | PostgreSQL 18                 |
                                                               | eventora_dev / eventora_test  |
                                                               | Check constraints + Row locks |
                                                               +-------------------------------+
```

## 2. Backend Layered Architecture

- **Routes (`src/routes/`)**: Bind HTTP endpoints, attach authentication (`authenticate`), role guards (`requireRole('ADMIN')`), and Swagger/OpenAPI annotations.
- **Middleware (`src/middleware/`)**: Request validation (`zod`), JWT authentication, RBAC authorization, rate limiting on `/api/auth/*`, and centralized error mapping (`AppError` -> consistent JSON error payload).
- **Controllers (`src/controllers/`)**: Parse validated HTTP inputs, invoke domain services, and format HTTP responses with proper status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`).
- **Services (`src/services/`)**: Core business rules (password hashing, JWT issuance, unique event codes, seat capacity arithmetic, atomic booking and cancellation transactions).
- **Repositories / Prisma (`src/repositories/`, `prisma/schema.prisma`)**: Persistence abstraction and PostgreSQL transaction primitives.

## 3. Database Schema & Entity Relationships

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
                                                                            | createdAt (UTC)  |
                                                                            | updatedAt (UTC)  |
                                                                            +------------------+
```

### Database-Level Integrity Constraints
1. `User.email`: `UNIQUE` constraint.
2. `Event.eventCode`: `UNIQUE` constraint.
3. `Event`: `CHECK ("totalSeats" > 0)`, `CHECK ("seatsAvailable" >= 0)`, `CHECK ("seatsAvailable" <= "totalSeats")`, `CHECK ("ticketPrice" >= 0)`.
4. `Booking.bookingReference`: `UNIQUE` constraint.
5. `Booking`: `CHECK ("tickets" > 0)`, `CHECK ("unitPrice" >= 0)`, `CHECK ("totalPrice" >= 0)`.
6. Foreign keys: `Booking.userId -> User.id` (`ON DELETE RESTRICT`), `Booking.eventId -> Event.id` (`ON DELETE RESTRICT`).

## 4. Concurrency-Safe Booking & Cancellation Strategy

### Booking (`POST /api/events/:id/book`)
Instead of a vulnerable read-then-write sequence (`SELECT seats` -> check in JS -> `UPDATE seats`), booking runs inside a single PostgreSQL `prisma.$transaction`:
1. Lock/read the event row (`SELECT ... FROM "Event" WHERE id = $1 AND "deletedAt" IS NULL FOR UPDATE`) or execute an atomic conditional update:
   - Check event exists, is not soft-deleted, and `dateTime > NOW()`.
   - Execute atomic conditional seat decrement:
     ```sql
     UPDATE "Event"
     SET "seatsAvailable" = "seatsAvailable" - $tickets,
         "updatedAt" = NOW()
     WHERE id = $eventId
       AND "deletedAt" IS NULL
       AND "dateTime" > NOW()
       AND "seatsAvailable" >= $tickets
     RETURNING "ticketPrice", "seatsAvailable";
     ```
2. If zero rows are updated, inspect why (not found/deleted -> `404`, already started -> `400`/`409`, insufficient seats -> `409 Conflict`) and abort.
3. Compute `totalPrice = unitPrice * tickets` using exact decimal arithmetic (never JS float math) and insert the `Booking` row inside the same transaction.
4. Any failure rolls back both the seat decrement and booking insert atomically.

### Cancellation (`POST /api/bookings/:id/cancel`)
Cancellation runs inside a single PostgreSQL `prisma.$transaction`:
1. Fetch the booking + event (`FOR UPDATE`), verify ownership (`booking.userId === authUser.id`, else `403 Forbidden`), and verify `event.dateTime > NOW()`.
2. Perform an atomic conditional state transition on `Booking`:
   ```sql
   UPDATE "Booking"
   SET status = 'CANCELLED', "cancelledAt" = NOW()
   WHERE id = $bookingId
     AND "userId" = $userId
     AND status = 'CONFIRMED'
   RETURNING tickets, "eventId";
   ```
3. Only if exactly 1 row was updated (preventing concurrent double-cancellation), atomically restore `seatsAvailable = seatsAvailable + $tickets` on `Event`.
4. If 0 rows were updated because `status` was already `CANCELLED`, return `409 Conflict` without modifying `Event.seatsAvailable`.
