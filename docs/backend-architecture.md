# Backend Architecture

## Scope

M.M Stitching is an internal tailoring-shop application. The backend is responsible for
persisted customer, order, garment, measurement, cutting, payment, settings, admin
authentication, and audit data. It is not an ecommerce or public booking system.

## Existing frontend

- React 19, TypeScript, Vite 8, React Router 7, and Tailwind CSS 4.
- Shared state is currently in `src/context/AppContext.tsx`.
- Customer, booking, order, measurement, and settings data is planned for the FastAPI
  backend; these workflows remain session-only demo state until migrated.
- Login uses the custom admin session API; deployment and initial admin provisioning
  are still pending.
- Cutting schedule, booking date calculations, and garment configuration are already
  represented in the frontend and should be preserved.

## Target architecture

```text
React UI
  -> typed service modules
  -> FastAPI privileged operations
  -> PostgreSQL
  -> transaction functions for multi-record operations
```

- Argon2id password hashes in `admin_users`
- cryptographically random 32-byte session tokens
- only SHA-256 hashed token values in `admin_sessions`
- HttpOnly, SameSite=Strict cookie storage (Secure on HTTPS)
- short-lived server-side sessions
- CSRF protection for state-changing requests
- login attempt limiting, input validation, and audit events

## Service boundaries

Recommended additions under `src/services/`:
- `client.ts`: FastAPI HTTP configuration
- `types.ts`: wire DTOs and API response types
- `auth/`: login, session, logout
- `customers/`: customer CRUD and search
- `garments/`: catalogue reads
- `measurements/`: version reads and reuse
- `bookings/`: transactional booking creation
- `orders/`: order history and updates
- `cutting/`: schedule and completion
- `payments/`: payment ledger operations

## Transaction boundary

Booking creation will be implemented as a PostgreSQL transaction. It will create or identify
the customer, allocates a unique slip number, creates the order and garment lines,
creates instruction and measurement records, links exact measurement versions, creates
cutting tasks, and records an initial payment when applicable. Any failure causes the
entire transaction to roll back.
