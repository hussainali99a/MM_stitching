# Backend Testing Report

## Milestone 1 validation

Date: 2026-12-07

| Check | Result |
|---|---|
| React/TypeScript/Vite production build | Pass |
| Cutting priority/date script | Pass |
| Project lint | Pass with existing React warnings |
| Supabase CLI installed | Pass, CLI 3.5.0 |
| Hosted Supabase project | Pass: `mm_stitching` is active and healthy |
| Remote migration preview | Pass: one pending foundation migration identified |
| Remote migration application | Pass: `20261207154028_backend_foundation.sql` applied to the hosted production database |
| Docker/local Supabase stack | Not used or required |

## Migration coverage

The foundation migration creates:

- 15 business/auth/audit tables
- garment seed records
- application settings seed
- updated timestamp triggers
- delivery-date recalculation for pending cutting tasks
- indexes and foreign keys
- RLS enablement for every exposed table
- revoke rules for `anon` and `authenticated`

## Not yet verified

- PostgreSQL migration execution in a running local Supabase stack
- RLS anonymous-access rejection
- Custom authentication login/session/logout behavior
- Transactional booking rollback
- Concurrent slip-number allocation
- Customer search and CRUD
- Payment totals and historical calculations

## Milestone 2 source validation

| Check | Result |
|---|---|
| React/TypeScript/Vite production build | Pass |
| Supabase Edge Function Deno type-check | Pass |
| Cutting priority/date script | Pass |
| Project lint | Pass with existing React warnings |
| Database migration | None required or applied |
| Hosted `admin-api` deployment | Pass; gateway JWT verification disabled for custom sessions |
| Unauthenticated session probe | Pass; returns no admin session |
| Local development origin CORS preflight | Pass for `http://127.0.0.1:5173` |
| First-admin provisioning | Pass; account created and temporary bootstrap secret removed |
| Live customer create/read/update persistence | Not verified; requires deployment and an admin account |
