# Pureflex ERP

Pureflex ERP stores its business records, settings, audit entries, notifications, project comments,
and UI preferences in a local SQLite database. New databases receive required system-setting
defaults when the app opens, but no sample business records are inserted.

## Requirements

- Node.js 24 or newer
- npm

## Run locally

```sh
npm install
npm run dev
```

By default, the database is created at `data/pureflex.sqlite`. Set
`PUREFLEX_SQLITE_PATH` to use a different absolute or working-directory-relative path.
The `data` directory and SQLite database files are ignored by Git.

For a production build:

```sh
npm run build
npm start
```

`npm start` serves the Node/Nitro build. The application does not use Supabase or require external
database credentials.

## Data and access

- Browser-stored ERP records from the former demo are discarded; they are not imported.
- CSV imports and record edits are persisted to SQLite on the local server.
- Authentication is disabled. Anyone who can reach the server can access or change its records;
  bind it to a trusted local network and do not expose it publicly.
- Document records store metadata only. File bytes and secure file downloads require separate
  storage.
- Back up the SQLite database file while the application is stopped, or use SQLite's online
  backup facilities.
