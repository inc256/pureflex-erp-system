# Pureflex ERP

Pureflex ERP stores its demo business records and project comments in one Supabase JSONB row.
The appearance is fixed to light mode for now. Required system-setting defaults are created when
the app opens; no sample business records are inserted.

## Requirements

- Node.js 24 or newer
- npm

## Run locally

```sh
npm install
npm run dev
```

For a production build:

```sh
npm run build
npm start
```

`npm start` serves the Node/Nitro build.

## Cloudflare Pages

The build automatically selects the `cloudflare-pages` Nitro preset when Cloudflare Pages
environment variables are present. For a Cloudflare Pages project, use:

```text
Framework preset: None
Build command: npm run build:cloudflare
Build output directory: dist
Node.js version: 24
```

Configure these variables in the Cloudflare Pages project settings:

### Public browser variables

- `VITE_SUPABASE_URL`: Supabase project URL. Configure for both production and preview
  environments.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: Supabase publishable/anonymous key. This is intended for
  browser use and must be configured for both production and preview environments.

### Private server variables

- `SUPABASE_URL`: Supabase project URL used by server functions. Configure for production and
  preview environments.
- `SUPABASE_PUBLISHABLE_KEY`: Publishable key used by server-side auth verification. Configure for
  production and preview environments.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key used only by trusted server functions.
  Configure as a secret for production and preview environments. Never add this key to a `VITE_`
  variable or use it in browser code.

Use the same Supabase project values in production and preview unless the preview environment is
intentionally testing a separate Supabase project. Cloudflare environment variables are build
bindings plus runtime bindings for server functions in this configuration.


Preview a Cloudflare build locally with:

```sh
npm run build:cloudflare
npm run preview:cloudflare
```

## Supabase demo storage

Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env` for local development and as server
environment variables in Vercel. Apply the migrations in timestamp order. If
`pureflex_demo_state` already exists, apply
[`supabase/migrations/20261203173200_complete_pureflex_demo_state.sql`](./supabase/migrations/20261203173200_complete_pureflex_demo_state.sql)
to add the singleton row, access controls, and update functions. Then apply
[`supabase/migrations/20261203174400_read_pureflex_demo_state_via_rpc.sql`](./supabase/migrations/20261203174400_read_pureflex_demo_state_via_rpc.sql)
to add the state-read function, followed by
[`supabase/migrations/20261203175300_allow_public_read_of_pureflex_demo_state.sql`](./supabase/migrations/20261203175300_allow_public_read_of_pureflex_demo_state.sql)
and
[`supabase/migrations/20261203175600_allow_public_demo_mutations.sql`](./supabase/migrations/20261203175600_allow_public_demo_mutations.sql)
to permit public demo reads and edits.

To transfer existing local records once after applying the migrations, run
`node --env-file=.env scripts/migrate-sqlite-demo.mjs`. The script reads the local database without
modifying it, refuses to overwrite a non-empty Supabase demo state, and reports only row counts.
Keep the local database as a backup until you verify the migrated data.

The service-role key must remain server-only: never give it a `VITE_` prefix or expose it in the
browser. This demo has no authentication; anyone who can access the app can view and change its
shared records. Do not use it for production or sensitive data.

## Data and access

- CSV imports, record edits, and comments are persisted in Supabase.
- Authentication is disabled; all visitors share the demo data.
- Demo-state read, record, and preference RPCs are executable by `anon` and `authenticated`, matching the unauthenticated shared-demo behavior. Anyone can edit this demo data, so do not store sensitive or production data here. Full-state import remains restricted to `service_role`.
- Document records store metadata only. File bytes and secure file downloads require separate
  storage.
