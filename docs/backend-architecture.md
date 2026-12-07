# Backend Architecture

## Scope

M.M Stitching is an internal tailoring-shop application. The backend is responsible for
persisted customer, order, garment, measurement, cutting, payment, settings, admin
authentication, and audit data. It is not an ecommerce or public booking system.

## Existing frontend

- React 19, TypeScript, Vite 8, React Router 7, and Tailwind CSS 4.
- Shared state is currently in `src/context/AppContext.tsx`.
- The customer directory now reads from Supabase; mock customers, bookings, orders,
  measurements, and settings remain session-only in other workflows.
- Login uses the custom admin session API; deployment and initial admin provisioning
  are still pending.
- Cutting schedule, booking date calculations, and garment configuration are already
  represented in the frontend and should be preserved.
- Existing environment variables are `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_PUBLISHABLE_KEY`. `@supabase/supabase-js` is installed.

## Target architecture

```text
React UI
  -> typed service modules
  -> Supabase Edge Functions for privileged operations
  -> PostgreSQL with RLS enabled
  -> transaction functions for multi-record operations
```

The browser may use the Supabase publishable key and Edge Function URL. It must never
receive the service-role key or database password. Direct browser access to business
tables will be denied. All browser data operations are expected to pass through Edge
Functions, which independently verify a custom admin session.

Supabase Auth will not be used. Custom authentication will use:

- Argon2id password hashes in `admin_users`
- cryptographically random 32-byte session tokens
- only SHA-256 hashed token values in `admin_sessions`
- HttpOnly, SameSite=Strict cookie storage (Secure on HTTPS)
- short-lived server-side sessions
- CSRF protection for state-changing requests
- login attempt limiting, input validation, and audit events

## Service boundaries

Recommended additions under `src/services/`:

- `client.ts`: Supabase/Edge Function HTTP configuration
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
