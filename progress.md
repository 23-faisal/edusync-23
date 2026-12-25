# EduSync 23 — Development Progress

_Last updated: 2026-12-25_

## Current Project Status

**Phase:** Phase 4 — Academic Management complete; next is Phase 5 — Student Management.

Completed through **T4.7**:

- Phase 0 — Audit, documentation/config cleanup, dependencies, env validation, test tooling.
- Phase 1 — PostgreSQL + Drizzle schemas, generated migrations `drizzle/0000`–`0007`, and idempotent seed script; migrations applied and seed verified live against the configured Neon PostgreSQL database.
- Phase 2 — Auth.js credentials authentication, sign-in/sign-out flows, session helpers, role guards, route protection via Next.js 16 `proxy.ts`, role-aware navigation, role dashboards/redirects, password change, and auth tests.
- Phase 3 (complete) — Responsive dashboard shell, typography/token alignment, scoped calendar styles, shadcn/ui primitives with Sonner toaster, reusable page-header/empty/error/loading/confirmation components, generic URL-driven `DataTable` demonstrated on the classes page, and route/global error boundaries plus a branded 404 page.
- Guest preview mode — unauthenticated visitors can click **Continue as guest** on `/sign-in` to explore the UI in a read-only admin preview with a persistent guest cookie, preview banner, exit action, and password/academic mutations blocked.
- Phase 4 (complete) — Database-backed academic management for sessions, classes, sections, subjects, class-teacher and subject-teacher assignments, and a conflict-checked class routine; DB-backed classes/subjects/lessons list pages with loading/error states and navigation links.

**Next:** Phase 5 — Student Management, starting with T5.1 student registration.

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
- Unit tests: 21 test files / 103 tests passing
- Build: production build passing (33 routes, proxy detected)

## Known Blockers / Open Items

- **Live auth/manual browser flow:** login, password-change, and new academic management forms are implemented and unit-tested; end-to-end manual browser verification is still pending.
- **Mock data:** dashboards and non-academic list pages (students, teachers, parents, attendance, exams, fees, etc.) still use `lib/data.ts` mock data until later phases replace them.

## Implemented Features

### Database foundation

- `drizzle.config.ts`, `lib/db/index.ts` (server-only PG/Drizzle client), validated `lib/env.ts`.
- Schemas for auth, academics, people, attendance, examinations, fees, communication, routine, class assignments, and audit tables (31 tables).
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

### Academic management (Phase 4)

- `/academic/sessions`: server-backed CRUD for academic sessions, one active session at a time, activate/close actions, delete guard for sessions with classes, audit log entries, and admin-only mutations (guests/teachers read-only).
- `/academic/classes`: CRUD for classes linked to academic sessions with uniqueness checks and audit logs.
- `/academic/sections`: CRUD for class sections with optional capacity and class linkage.
- `/academic/subjects`: CRUD for subjects with unique code/name validation, descriptions, active status, and assignment counts.
- `/academic/assignments`: class-teacher assignments per class+section and subject-teacher assignments per teacher+subject+class+section, with duplicate prevention, removal, and audit logs.
- `/academic/routine`: weekly class routine management with day/time/subject/teacher/room, conflict prevention for overlapping class-section lessons and teacher schedules, CRUD actions, and audit logs.
- `/lists/classes`, `/lists/subjects`, `/lists/lessons`: replaced mock pages with database-backed `DataTable` views using search/filter/sort/pagination, loading skeletons, and route error boundaries; management links for admins.
- Sidebar navigation adds the Academics section (Sessions, Manage classes, Sections, Manage subjects, Assignments, Class routine) for admins and teachers.

## Roadmap Status

- Phase 0: complete
- Phase 1: complete (migrations applied and seed verified live)
- Phase 2: complete in code; manual browser verification pending
- Phase 3: complete
- Phase 4: complete (T4.1–T4.7)
- Phases 5–13: pending

### Completed this pass

- Phase 4 academic management (T4.1–T4.7), schema migration `0007_lean_legion.sql` applied to the configured database, tests added (21 files / 103 tests), typecheck/lint/build passing.
