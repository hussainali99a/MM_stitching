# Backend Integration Plan

## Milestone status

- **Milestone 1 — Supabase connection:** implemented as a read-only connection check.
  The existing foundation migration is already applied to the hosted database; no
  additional schema changes were made for this milestone.
- **Milestone 2 — Admin authorization and customer CRUD:** implementation is in the
  repository, the `admin-api` function is deployed, and the initial admin account has
  been provisioned. Authenticated customer persistence verification is still pending.

The browser never receives a service-role key. Direct browser table grants remain
revoked; privileged reads and writes go through the custom-session Edge Function.

## Milestone sequence

### 1. Supabase connection

- Install `@supabase/supabase-js`.
- Read only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- Keep a publishable key; never add a service role key to Vite environment variables.
- Confirm no direct-table exposure is granted to the browser.

### 2. Existing database foundation

- The applied foundation migration already defines the required business tables,
  constraints, seed catalogue, RLS, and browser-role revocations.
- Do not add a duplicate schema migration. Propose a migration only when a later
  feature demonstrably needs a missing field or constraint.

### 3. Security

- Enable RLS on every business table.
- Revoke broad anonymous/authenticated grants.
- Create Edge Functions only as privileged entry points.
- Verify custom sessions in every privileged function using the service-role key held
  exclusively in Edge Function secrets.
- Audit sensitive operations.

### 4. Custom authentication and authorization

- The `admin-api` Edge Function implements login/session/logout, an initially
  secret-gated admin bootstrap endpoint, and customer operations.
- Provision the initial admin outside committed source using the one-time bootstrap
  secret; remove that secret after provisioning.
- Use HttpOnly, SameSite=Strict cookies (Secure on HTTPS), exact-origin checks, and
  session-derived CSRF protection.
- Do not use Supabase Auth or localStorage session tokens.
- Verify expired/revoked sessions and login-rate limits after deployment.

### 5. Frontend module migration

Replace mock modules module by module:

1. customer search and CRUD (implemented; deployment verification pending)
2. garment catalogue
3. measurement history
4. transactional booking
5. existing-customer booking
6. order history and updates
7. cutting schedule
8. payment history
9. dashboard and settings

Preserve route structure and page layouts. Add loading, error, empty, duplicate-submit,
and refresh behavior around real operations.

## Existing admin API contract

`/functions/v1/admin-api/login` (POST)

- JSON: `{ "username": "...", "password": "..." }`
- Success: HttpOnly session cookie plus `{ "admin": { "id", "username", "displayName" }, "csrfToken": "..." }`
- Failure: `400` invalid input, `429` rate limited, `401` invalid credentials

`/functions/v1/admin-api/session` (GET)

- Success: current admin and CSRF token, or `admin: null` if there is no valid session

`/functions/v1/admin-api/logout` (POST)

- Revokes the session associated with the cookie
- Success: `204`

Customer routes require the admin cookie. Mutating requests also require a CSRF token:

- `GET /functions/v1/admin-api/customers`
- `GET /functions/v1/admin-api/customers/:id`
- `POST /functions/v1/admin-api/customers`
- `PATCH /functions/v1/admin-api/customers/:id`

The one-time `POST /functions/v1/admin-api/bootstrap` endpoint requires the
`ADMIN_BOOTSTRAP_TOKEN` secret and refuses to create an account when any admin already
exists.

For local development, Vite proxies `/functions/v1/admin-api` to the configured
`VITE_SUPABASE_URL`. Production hosting must provide the same-origin reverse proxy
route and forward request cookies and `Set-Cookie`; configure `APP_ALLOWED_ORIGINS`
with the exact frontend origin(s). Do not point browser requests directly at a
cross-site function URL because browsers may block its session cookie.

### Milestone 2 deployment and first-admin setup

No SQL migration is required for customer CRUD or the custom session records.

1. Install/authenticate the Supabase CLI and identify the hosted project reference.
2. Set `APP_ALLOWED_ORIGINS` to the exact local and deployed frontend origins, and
   set a one-time random `ADMIN_BOOTSTRAP_TOKEN` as Edge Function secrets. Do not put
   either value in Vite environment variables.
3. Deploy with
   `supabase functions deploy admin-api --remote=<project-ref> --no-verify-jwt`.
   Gateway JWT verification is disabled for this function because it validates its own
   HttpOnly admin session. The platform-provided `SUPABASE_URL` and
   `SUPABASE_SERVICE_ROLE_KEY` are used only inside the function.
4. Start the frontend with `npm run dev`, then run `npm run admin:provision`. Enter
   the one-time token and choose the username, display name, and password in the
   interactive prompts. No default credentials are created.
5. Remove `ADMIN_BOOTSTRAP_TOKEN` from Edge Function secrets immediately after
   successful provisioning. The bootstrap endpoint refuses provisioning if any admin
   already exists.
6. Sign in through the app and verify customer create, list/search, profile, and update
   against the hosted project. Do not report persistence as verified until these
   operations succeed.

Transactional booking:

- Request: customer identity/details, booking/delivery dates, garment lines, fitting,
  instructions, measurement profiles/values, payment advance, and idempotency key
- Success: complete booking, customer, garment lines, measurements, cutting tasks,
  and payment result
- Failure: `400` validation, `401` authorization, `409` conflict, `500` unexpected
- Any database failure rolls back all records

## Security risks and mitigations

- **Custom authentication complexity:** Argon2id support and timing-safe verification
  must be implemented/tested server-side only.
- **Raw token exposure:** Generate random tokens; send once in a cookie; store only
  SHA-256 hash/token digest server-side.
- **Cookie theft/CSRF:** HttpOnly Secure cookie, strict SameSite policy, origin checks,
  and CSRF token or an equivalent robust mechanism for mutating requests.
- **Brute-force login:** IP/account limits, generic failures, exponential or fixed
  cooldown policy, and audit logs.
- **Service-role misuse:** Edge Functions must verify sessions and roles before each
  privileged database operation.
- **Direct data access:** RLS and explicit revoked/granted privileges deny anonymous
  reads/writes.
- **Measurement overwrite:** Measurements are append-only and historical order garment
  lines retain exact profile references.
- **Race conditions:** Unique slip-number constraints and transaction/retry logic.
- **Date shifts:** Store all calendar dates as `date` and use date arithmetic rather
  than JavaScript or UTC timestamp conversion.
- **Audit gaps:** Record admin identity for login, logout, mutations, cutting completion,
  and payment changes.

## Required approval decisions

Before implementation:

1. Approve placeholder catalogue prices until the final price list is supplied.
2. Confirm whether repeated same-garment selections are separate measurement lines.
3. Confirm the initial order-status and payment-method enums.
4. Configure the exact allowed browser origins for deployment.
