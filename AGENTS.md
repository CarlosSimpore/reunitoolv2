<!-- bmad:context -->
<!-- Verified 2026-10-23 against 601b79a. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## reunitool

Plateforme souveraine d'intelligence de réunions. Node 22/Express, React 19/Vite, PostgreSQL avec Row-Level Security (RLS), Docker/Caddy. Docs détaillées dans `docs/`: `codebase-overview.md` (architecture), `api-documentation.md` (spécification API), `roles-and-capabilities.md` (RBAC).

## Policy

- Never push to main or production without passing all tests (`npm run test` et `npm run lint`).
- Never bypass PostgreSQL Row-Level Security (RLS) or trust client-supplied tenant headers; tenant context must resolve strictly from session cookies or verified extension tokens in `server.ts`.
- Never edit or rename existing migration files in `db/migrations/`; add a new sequential file for any schema modification.
- Never edit or overwrite an official report with status `VALIDE` — all mutation attempts must fail with `OfficialReportLockedError` (HTTP 409).
- Never store raw passwords or use weak hashes; authentication strictly requires Argon2id.

## Where things are

- Backend API monolith: `server.ts`
- Database repository and queries: `server/db/repository.ts` (all PG interactions live here)
- Chrome Extension (Manifest v3): `chrome-extension/` (build via `npm run build:extension`)
- Frontend application: `src/` (views in `src/components/views/`, layout in `src/components/layout/`)
- Database migrations: `db/migrations/`

## Running and verifying

- In-memory test suite runs via `npm run test` without requiring external databases; full test suite takes ~8s.
- `npm run lint` (`tsc --noEmit`) validates TypeScript types across the entire project; `npm run test` does not cover this.
- Integration with PostgreSQL requires `docker compose up -d db` and `npm run db:migrate`.
- Full artifact build: `npm run build:all` (bundles frontend, server via esbuild, and Chrome extension).

## Conventions that differ from defaults

- Multi-tenant DB operations must explicitly set transaction-local settings (`app.current_org_id`, `app.current_role`).
- Styling uses Tailwind CSS v4 via `@tailwindcss/vite`; do not add legacy `tailwind.config.js`.
- Chrome extension communicates via temporary 6-digit pairing codes (`/api/extension/pairing-code`), never embedding permanent secrets.

## Known pitfalls

- n8n webhook callback (`/api/v1/n8n/callback`) must remain idempotent: retries must update without creating duplicate audit logs or crashing on locked reports.
- Chrome Extension uses Manifest V3 offscreen API; DOM manipulation APIs cannot be called directly from background service workers.

<!-- /bmad:context -->
