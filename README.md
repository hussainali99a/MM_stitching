# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## Supabase database

Copy `.env.example` to `.env.local` and set the project's HTTPS URL and publishable key. Never put a secret or service-role key in a `VITE_` variable. Check the configuration with:

```sh
npm run env:check
```

The database scripts target the linked Supabase project and use the CLI v3 `--remote` flag:

- `npm run db:migrations` lists remote migration history.
- `npx supabase db push --remote --dry-run` previews pending migrations.
- `npm run db:push` applies pending migrations only after explicit CLI confirmation.

The app uses email/password sign-in and invitation-only administrator accounts. The first existing Auth user creates the shop and receives the initial administrator membership on sign-in. Once that setup is complete, an administrator can invite another administrator from **Settings**. The invitee must open the email link, confirm their email, and set a password before receiving access. All invited accounts have the same administrator permissions; there is no staff role.

Invitations use the server-side `invite-admin` Edge Function and an allowlist stored in the private database schema. The browser never receives a secret key and cannot create memberships. Set `APP_URL` to the exact origin of the deployed frontend, then deploy the function after applying the approved migration. The function rejects other browser origins and always sends invite links back to this configured app:

```sh
npx supabase secrets set APP_URL=https://your-app.example.com --remote=glgsjsbmofnmownpayvv
npx supabase functions deploy invite-admin --remote=glgsjsbmofnmownpayvv --use-api
```

In Supabase Authentication settings, disable public signups, enable email confirmations, and allow the local and deployed app URLs ending in `/complete-invite`. Configure production SMTP so invite emails can be delivered reliably. The database also rejects Auth user creation unless the email has a current administrator invitation.

Do not set a secret or service-role key in a `VITE_` variable, `.env.local`, or browser code.

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
