# Backend Security Checklist

## Status

The custom-auth and customer CRUD implementation is present in source. It is not
considered operational until the function is deployed, configured, and exercised with
an authorized admin session.

## Database

- [x] RLS enabled on every business table.
- [x] Broad direct grants revoked from `anon` and `authenticated`.
- [x] No permissive RLS policy created in the foundation migration.
- [ ] Privileged Edge Function role separated and least-privilege grants reviewed.
- [x] Login, logout, and customer create/update operations have audit writes.
- [ ] Database tests prove anonymous access is denied.

## Custom authentication

- [x] Initial admin provisioned out of source control.
- [x] Admin password is stored as an Argon2id hash; provisioning uses a minimum 12-character password.
- [x] Password re-derivation and fixed-length secret comparison run server-side.
- [x] Random session token generated with a cryptographically secure generator.
- [x] Concurrent bootstrap requests are constrained to one fixed unique admin ID.
- [x] Only the SHA-256 token digest is stored in the database.
- [x] Session cookie is HttpOnly, SameSite=Strict, and Secure for HTTPS.
- [x] Eight-hour session expiry and logout revocation are implemented.
- [x] Per-IP failed-login throttling and generic invalid-credential responses are implemented.
- [x] Exact-origin and session-derived CSRF checks protect state-changing requests.
- [x] Admin sessions are checked before every protected operation in the Edge Function.
- [x] Temporary bootstrap secret removed after provisioning.
- [ ] Deployed Edge Function behavior and abuse/race scenarios verified.

## Secrets and browser safety

- [x] Publishable frontend environment variables are documented.
- [ ] Hosted function deployment verified to use only the platform Edge Function service-role secret.
- [ ] No database password or service key stored in Vite or React source.
- [ ] No permanent authentication token stored in localStorage.

## Data integrity

- [x] Measurement history schema is append-oriented.
- [x] Order garments reference measurement profiles.
- [x] Line total is constrained to quantity multiplied by unit price.
- [x] Cutting task uniqueness is constrained per order garment.
- [ ] Booking and measurement writes execute in one database transaction.
- [ ] Rollback and concurrent slip-number tests pass.
