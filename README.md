# M.M Stitching

M.M Stitching is an internal management system for a men's tailoring shop. It helps the owner and authorized staff manage customers, bookings, garment measurements, order progress, cutting schedules, deliveries, payments, reports, and shop settings. It is an operations tool, not an ecommerce storefront.

## Features

- **Dashboard:** Shop activity summaries, a live clock, recent bookings with their creation timestamps, and a view of completed orders.
- **Bookings:** Create bookings for new or existing customers, record garments and measurements, and manage booking and delivery dates.
- **Customers:** Search customer records and view customer profiles and their order history.
- **Orders:** Review bookings, update order status, and track delivered/completed work.
- **Daily Cutting:** View and manage the cutting schedule.
- **Measurements:** Review saved measurement records and reuse them when creating bookings.
- **Reports:** View business reports.
- **Settings:** Manage shop settings and invite team members.
- **Interface:** Responsive desktop, tablet, and phone layouts, with persisted light and dark themes. The shared header includes a refresh action for reloading shop records.

## Roles and access

The application supports two shop roles:

- **Owner:** Full shop access, including Reports and Settings. Owners can invite other owners or staff.
- **Staff:** Access to the day-to-day shop screens. Reports and Settings are not shown in staff navigation.

Authentication uses Supabase email/password sessions. Accounts are invitation-based; public signups should remain disabled after the initial shop account is provisioned. Invited users complete the invitation through the `/complete-invite` route.

## Technology

- React 19, TypeScript, Vite, and React Router
- Supabase Auth, Postgres, Row Level Security, and an Edge Function for invitations
- Lucide React icons and the project's CSS theme/responsive styles
- Capacitor Android configuration (`capacitor.config.ts`)

## Project layout

```text
src/
  components/       Shared interface components and layout
  context/          Authentication and shop-data providers
  pages/            Login and shop-management screens
  services/         Supabase and business-data access
  types/            Application data types
  utils/            Shared utilities, including date formatting
supabase/
  functions/        Supabase Edge Functions
  migrations/       Database schema, policies, and workflow changes
scripts/            Environment checks and owner provisioning
```

## Local development

### Prerequisites

- Node.js 24 or newer. This also satisfies the installed Capacitor CLI's Node.js requirement.
- npm
- Access to the M.M Stitching Supabase project for authenticated application use

### Install and configure

From the repository root, install dependencies and copy the environment template:

```powershell
npm install
Copy-Item .env.example .env.local
```

Set these variables in `.env.local`:

| Variable | Description |
| --- | --- |
| `VITE_SUPABASE_URL` | HTTPS URL of the Supabase project |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key for the project |

The `VITE_` variables are included in the browser bundle. **Never put a Supabase secret key or service-role key in a `VITE_` variable, `.env.local` used by the frontend, or client-side code.** Keep `.env.local` private and out of version control.

Validate the local configuration and start the development server:

```powershell
npm run env:check
npm run dev
```

## Supabase setup and deployment

The SQL migrations in `supabase/migrations/` define the shop data model, membership roles, access policies, invitations, and booking/order workflows. Apply them to the intended Supabase project before using the application. Review pending changes before applying them to a production database.

The repository's database scripts target the linked remote project. Authenticate the Supabase CLI and link the project once:

```powershell
npx supabase link --project-ref "your-project-ref"
npm run db:migrations
npx supabase db push --remote --dry-run
npm run db:push
```

`npm run db:push` applies pending migrations to the linked project and uses the CLI's confirmation prompt. Do not use it against production without reviewing the migration list and dry-run output.

### Initial owner

The initial shop owner must have a Supabase Auth user. The app can bootstrap the initial shop membership when the sole initial Auth user signs in and no shop membership exists. Alternatively, a trusted administrator can provision the initial shop with the repository script after migrations have been applied:

```powershell
$env:SUPABASE_URL = "https://<your-project-ref>.supabase.co"
$env:SUPABASE_SECRET_KEY = "<server-side-secret-key>"
npm run db:provision-owner -- "replace-with-auth-user-uuid" "M.M Stitching"
```

The provisioning script accepts `SUPABASE_SECRET_KEY` or the legacy `SUPABASE_SERVICE_ROLE_KEY`. These are privileged server-side credentials: use them only in a trusted administrator shell, never in the frontend or a committed file.

### Owner invitations

Invitations are sent by the `invite-admin` Edge Function. Only an active owner can invite an account. The function checks the caller's membership, reserves the invitation in the database, and sends an invitation email; the browser does not receive a Supabase secret key.

Set `APP_URL` to the exact HTTPS origin where the frontend is hosted (without a path), then deploy the function to the linked project:

```powershell
npx supabase secrets set APP_URL=https://your-app.example.com --remote="your-project-ref"
npx supabase functions deploy invite-admin --remote="your-project-ref" --use-api
```

In Supabase Authentication settings:

1. Keep public signups disabled.
2. Configure email delivery/SMTP and email confirmation for the invitation flow.
3. Add the local and deployed callback URLs ending in `/complete-invite` and `/reset-password` to the allowed redirect URLs.

The function validates the browser origin against `APP_URL`. If invitation emails fail, check the configured origin, Auth email settings, and the Edge Function logs.

## Available scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check the project and create a production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run Oxlint on `src/` |
| `npm test` | Run the Node.js test runner |
| `npm run env:check` | Validate required frontend Supabase variables in `.env.local` |
| `npm run db:migrations` | List local migrations and linked remote migration history |
| `npm run db:push` | Apply pending migrations to the linked remote project |
| `npm run db:provision-owner -- <auth-user-uuid> <shop-name>` | Provision the initial shop owner from a trusted shell |

## Production and Android

Run `npm run build` to generate the static web application in `dist/`. Deploy that output to the chosen web host and set `APP_URL` to the deployed origin for invitation emails.

The Android wrapper is configured with Capacitor in `capacitor.config.ts`; it uses `dist/` as its web directory and the app ID `com.mmstitchingart.app`. Build the web app before syncing or packaging the Android application. Android packaging also requires the Android SDK and Android Studio.

## Validation

Use the project scripts before release:

```powershell
npm run env:check
npm run lint
npm test
npm run build
```
