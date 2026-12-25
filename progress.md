# EduSync 23 — Development Progress

_Last updated: 2026-12-24_

## Current Project Status

**Phase:** Phase 3 — Shared UI and Layout Foundation in progress.

Completed through **T3.6** plus **guest preview mode** — Phase 3 is complete:

- Phase 0 — Audit, documentation/config cleanup, dependencies, env validation, test tooling.
- Phase 1 — PostgreSQL + Drizzle schemas, generated migrations `drizzle/0000`–`0006`, and idempotent seed script.
- Phase 2 — Auth.js credentials authentication, sign-in/sign-out flows, session helpers, role guards, route protection via Next.js 16 `proxy.ts`, role-aware navigation, role dashboards/redirects, password change, and auth tests.
- Phase 3 (complete) — Responsive dashboard shell, typography/token alignment, scoped calendar styles, shadcn/ui primitives with Sonner toaster, reusable page-header/empty/error/loading/confirmation components, generic URL-driven `DataTable` demonstrated on the classes page, and route/global error boundaries plus a branded 404 page.
- Guest preview mode — unauthenticated visitors can click **Continue as guest** on `/sign-in` to explore the mock-data UI in a read-only admin preview with a persistent guest cookie, preview banner, exit action, and password changes blocked.

**Next:** Phase 4 — Academic Management, starting with T4.1 academic sessions CRUD.

## Stack

- Next.js `16.2.7` (App Router), React `19.2.4`, TypeScript strict
- Tailwind CSS v4, shadcn/ui (`radix-maia` style), Lucide React
- PostgreSQL + Drizzle ORM + `pg`
- Auth.js `next-auth@5.0.0-beta.32` (Drizzle adapter, JWT sessions, credentials)
- Zod, React Hook Form, TanStack Query
- Vitest + React Testing Library + jsdom

## Repository Snapshot

- Branch: `main`
- Remote: `origin` → `git@github.com:23-faisal/edusync-23.git` (SSH; pushes working)
- Package manager: `pnpm`
- Environment: no committed `.env*`; `.env.example` documents required variables
- Unit tests: 19 test files / 84 tests passing
- Build: production build passing (26 routes, proxy detected)

## Known Blockers / Open Items

- **Live database verification:** no local PostgreSQL server is available (`psql`, `postgres`, `pg_isready`, `docker`, `podman` absent; no passwordless sudo). Migration application (`T1.3`) and seed execution (`T1.10`) are generated/scripted but not verified live.
- **Live auth flow:** login and password-change UI/actions are implemented and unit-tested, but end-to-end verification against a real database is blocked pending PostgreSQL.
- **Mock data:** list pages, dashboard charts, and tables still use `lib/data.ts` mock data until later phases replace them.

## Implemented Features

### Database foundation

- `drizzle.config.ts`, `lib/db/index.ts` (server-only PG/Drizzle client), validated `lib/env.ts`.
- Schemas for auth, academics, people, attendance, examinations, fees, communication, and audit tables (29 tables).
- Migrations generated in `drizzle/`; idempotent `lib/db/seed.ts` plus `db:seed` script.

### Authentication and authorization

- `auth.ts` Auth.js config: Drizzle adapter, credentials provider with bcrypt verification, 7-day JWT sessions, `id`/`role` claims.
- `/sign-in` branded page, accessible client form, validated server action, safe callback URL handling, generic error states.
- Sign-out server action and accessible user dropdown menu.
- `lib/auth/session.ts`: `requireUser`, `requireRole`, role guard helpers.
- `proxy.ts` for Next.js 16 request interception with pure decision logic in `lib/auth/proxy.ts`.
- Role dashboards and redirects: `/admin`, `/teacher`, `/student`, `/parent`, `/dashboard`, and session-aware root redirect.
- `/profile` read-only profile and `/settings` password-change flow with current-password verification and bcrypt rehash.
- Unit tests for auth validation, roles, redirects, proxy logic, session guards, and sign-in action.

### Shared UI and layout

- Responsive `DashboardShell` with desktop sidebar, mobile slide-over navigation, backdrop, Escape handling, scroll lock, and independent scrolling.
- Role-aware navigation from server session with active-route state.
- Figtree typography via `--font-figtree` mapped into Tailwind font tokens.
- Scoped `.edu-calendar` styles and deterministic event color classes.
- shadcn/ui primitives available: `avatar`, `badge`, `button`, `calendar`, `card`, `chart`, `dialog`, `dropdown-menu`, `form`, `input`, `label`, `pagination`, `select`, `separator`, `sheet`, `skeleton`, `sonner`, `table`, `textarea`.
- Global Sonner `<Toaster />` mounted in root layout.
- Guest preview mode: `/sign-in` offers **Continue as guest**, sets a 7-day HTTP-only cookie, allows read-only access to protected mock UI as a guest admin, displays a preview banner, blocks password changes for guests, and supports exiting preview mode.
- Shared UI states: `PageHeader`, `EmptyState`, `ErrorState`, `TableLoadingState`, `PageLoadingState`, and accessible `ConfirmDialog` with pending and error handling.
- Generic URL-driven `DataTable` with debounced search, filters, sortable columns, pagination, page-size controls, empty/reset states, loading skeleton rows, and server-side mode support. The mock classes page now uses it as a working example.
- Route-level `app/error.tsx` and root `app/global-error.tsx` boundaries with retry actions and error reference digests, plus a branded `app/not-found.tsx` 404 page.

## Roadmap Status

- Phase 0: complete
- Phase 1: code complete; live DB apply/seed verification blocked
- Phase 2: complete in code; live auth verification blocked
- Phase 3: complete
- Phase 4: T4.1–T4.4 complete; T4.5–T4.7 pending
- Phases 5–13: pending

### In progress this pass

- T4.1–T4.4 academic management: database-backed CRUD for academic sessions (with one-active-session rule and audit logs), classes, sections linked to classes, and subjects with code/status management.
