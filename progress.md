# EduSync 23 — Development Progress

_Last updated: 2026-12-30_

## Current Project Status

**Phase:** Phase 9 — Examination and Results in progress; T9.3 complete, next is T9.4. Subject-wise marks entry is live for assigned teachers and class teachers with admin/super-admin override, alongside school-scoped examination management and grading configuration. School-scoped grading scales and grade bands are live for administrators with read-only access for all other roles. Student and staff attendance, scoped history reports, class-teacher absence alerts, parent contact follow-up, and role-scoped attendance statistics are live.

Completed through **T9.3**:

- Phase 0 — Audit, documentation/config cleanup, dependencies, env validation, test tooling.
- Phase 1 — PostgreSQL + Drizzle schemas, generated migrations `drizzle/0000`–`0008`, and idempotent seed script; migrations applied and seed verified live against the configured Neon PostgreSQL database.
- Phase 2 — Auth.js credentials authentication, sign-in/sign-out flows, session helpers, role guards, route protection via Next.js 16 `proxy.ts`, role-aware navigation, role dashboards/redirects, password change, and auth tests.
- Phase 3 (complete) — Responsive dashboard shell, typography/token alignment, scoped calendar styles, shadcn/ui primitives with Sonner toaster, reusable page-header/empty/error/loading/confirmation components, generic URL-driven `DataTable` demonstrated on the classes page, and route/global error boundaries plus a branded 404 page.
- Guest preview mode — unauthenticated visitors can click **Continue as guest** on `/sign-in` to explore the UI in a read-only admin preview with a persistent guest cookie, preview banner, exit action, and password/academic mutations blocked.
- Phase 4 (complete) — Database-backed academic management for sessions, classes, sections, subjects, class-teacher and subject-teacher assignments, and a conflict-checked class routine; DB-backed classes/subjects/lessons list pages with loading/error states and navigation links.
- Phase 5 (complete) — Student registration with auto-generated/validated admission numbers, hashed student accounts, class/section assignment, edit and audited status management (active/inactive/graduated/transferred), profile page with academic summary, and a DB-backed searchable/filterable student directory.
- Phase 6 (complete) — Teacher registration with auto-generated/validated employee IDs, hashed teacher accounts, edit and audited status management (active/inactive/on leave), profile page with class and subject assignments, and a DB-backed searchable/filterable teacher directory.
- T6.5.1 (complete) — Multi-school schema foundation: `schools` and `school_holidays` tables, `school_id` ownership on school-scoped tables, school-scoped composite uniqueness (including school+username and school+email), indexes, seed updates, and migration `0008` backfilling existing data into the default **EduSync 23 Demo School** (`EDUSYNC23`).
- T6.5.2 (complete) — Role expansion and School ID + username authentication: seven platform roles (`super_admin`, `admin`, `accounts`, `class_teacher`, `teacher`, `student`, `parent`), migration `0009` adding enum values, credentials login scoped by active school code or reserved platform School ID, `schoolId`/`username` session claims, role-aware dashboards/navigation, and env-driven Super Admin bootstrap in the seed script.
- T6.5.3 (complete) — School context and tenant isolation foundation: DB check constraint enforcing one-school membership for non-super-admin users and global null-school membership for `super_admin` (migration `0010`), school access resolution/guard helpers, `SchoolScope` query/action scoping helper, active-school cookie context, Super Admin school switcher in the top bar, `/access-denied` page, and unit tests covering cross-school denial, active-school resolution, and switcher actions.
- T6.5.4 (complete) — Super Admin school management: create/edit/suspend/reactivate schools, onboard school Admins and Accounts users, change Admin passwords, cross-school overview, school detail, and global/per-school append-only history.
- T6.5.5 (complete) — School-scoped module retrofit and guest preview scoped to the designated preview school.
- T6.5.6 (complete) — Centralized permission matrix, server-side permission guards, and disabled self-service password changes.
- T6.5.7 (complete) — Multi-school/all-role idempotent seed data, live backfill verification, and regression tests for school isolation, credentials login and `(school_id, username)` uniqueness, password-change authority, and guest preview read-only scope.
- T6.5.8 (complete) — School-managed account provisioning: Admin/Super Admin account management page, Admin-created/removed Accounts users, school-scoped password changes for non-Administrator accounts with Super Admin-only Administrator password authority, and audited credential/account actions.
- T7.1 (complete) — Parent profile creation and account linkage scoped to the active school: Admin/Super Admin-set initial passwords, generated parent username/email with collision retry (placeholder format centralized in `lib/parents/identity.ts`), audited creation, and read-only parent visibility for teachers and other authorized staff.
- T7.2 (complete) — Database-backed parent directory at `/lists/parents` with search, status/link-status/primary-guardian filters, sorting, pagination, loading/error states, linked-student summaries, and admin/teacher access rules; removed the mock parent table/data.
- T7.3–T7.6 (complete) — One-parent-per-child link management with audit logs and migration `0011`; parent and student portals scoped to own/linked records with published-results-only visibility, authorized receipt access, and portal access-control tests.
- T8.1 (complete) — Student attendance marking by class/section/date for assigned class teachers, admins, and super admins, with Zod validation, active-school scoping, duplicate prevention, admin corrections, audit logs, and roster UI including read-only guest preview.
- T8.2 (complete) — Staff attendance for admins, accounts, class teachers, and teachers with self check-in, duplicate prevention, Admin/Super Admin on-behalf marking and corrections with previous-value audit logs, staff directory/history queries, and `/staff-attendance` UI including guest read-only preview.
- T8.3 (complete) — Scoped attendance history and reports at `/attendance-reports` with date range, class, section, student/staff, and status filters for admins, accounts, class teachers, and teachers, with full-school, assigned-section, and self-only staff scope plus summary cards.
- T8.4 (complete) — Working-day/holiday-aware absence alert engine for assigned class teachers: separate consecutive (2 school days) and monthly (3 school days) thresholds, per-student/rule/month deduplication, read/unread state actions, class-teacher dashboard alerts, admin school-wide alerts, and audit logs.
- T8.5 (complete) — Class-teacher parent contact workflow at `/attendance-follow-up` linked from absence alerts and attendance reports: stored parent phone display with optional `tel:` links, manual contact method/note logging, scoped communication history, append-only records, audit logs, and guest read-only preview.
- T8.6 (complete) — Role-scoped attendance statistics/summary views: platform-wide per-school student/staff statistics for super admin, school-wide statistics for admin/accounts, assigned-section student plus own staff statistics for class teachers/teachers, and personal/linked-child summaries for students and parents on their dashboards.
- T8.7 (complete) — Attendance permission, scope, and notification regression coverage across roles, guest preview, cross-school denial, and absence-alert behavior.
- T9.1 (complete) — School-scoped examination and exam schedule management at `/lists/exams`: Zod-validated exam CRUD and class/subject schedule CRUD for admins and super admins, assigned-class exam/schedule visibility for teachers and class teachers, read-only guest preview, duplicate handling, audit logs, and DB-backed tabs with loading/error states.
- T9.2 (complete) — School-scoped grading scale and grade band configuration at `/academic/grading`: Zod-validated scale/band CRUD and activation for admins and super admins with read-only visibility for all roles, non-overlapping percentage ranges and duplicate prevention, single-active-scale semantics, audit logs, and DB-backed tabs with loading/error states.
- T9.3 (complete) — Subject-wise marks entry at `/academic/marks`: Zod-validated marks entry per exam schedule and class section with marks range and absence validation, assigned subject-teacher and class-teacher class/subject/section scoping, admin/super-admin override, published-exam locks, audit logs, and DB-backed roster UI with loading/error states and guest read-only preview.

**Next:** T9.4 — Result calculation/storage with draft and published states; only assigned `class_teacher` (for their class/section) and `admin` (within their school) can publish results, with `super_admin` override and audit logs. The product direction is a multi-school platform with roles `super_admin`, `admin`, `accounts`, `class_teacher`, `teacher`, `student`, and `parent`, plus accounts-managed finance with downloadable receipts.

Confirmed product decisions for Phase 6.5+:

- Each non-super-admin user belongs to exactly one school. School IDs are globally unique and usernames are unique within each school.
- School users sign in with **School ID + username + password**; the School ID identifies the school context. Super Admin signs in with the reserved platform School ID (`SUPER_ADMIN_SCHOOL_ID`, default `PLATFORM`).
- Initial Super Admin is env-bootstrapped (`SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD`); existing data backfills into **EduSync 23 Demo School** (`EDUSYNC23`) with the existing seeded admin as school Admin.
- Student/parent usernames will be generated (tentative: `student_name+dob+random@school_name` and `parent_name+student_name+random@school_name`); exact format to finalize later. Parent provisioning (T7.1) centralizes the placeholder format `parent.<parent-name-slug>.<random-hex>` with email `@<school-code>.parents.edusync23.local` in `lib/parents/identity.ts` so it can be finalized without changing actions/UI.
- Accounts can read basic student/class info for billing; Admin is read-only for finance but can create/delete `accounts`-role users. No forced first-login password change. Admin changes passwords for all school accounts (staff, students, parents); Super Admin changes Admin passwords. No self-service password change or email reset.
- **Continue as guest** stays available in production as a read-only preview; in multi-school mode it should be restricted to a designated demo/preview school so private real-school data is not exposed.
- Every Admin and Accounts decision is recorded in an append-only **History** section that Admin cannot delete or modify.
- School staff self-mark attendance with Admin/Super Admin correction. Class Teachers take student attendance and receive alerts when a student is absent for 2 consecutive school days OR accumulates 3 absent school days total in the same calendar month (alert once when the monthly threshold is reached); school working days default Mon–Fri, holidays excluded. Parent phone is shown in-app for manual calling and contact logging.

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
- Environment: no committed `.env*`; `.env.example` documents required variables (including optional `SUPER_ADMIN_*` and `SEED_DEMO_PASSWORD` variables)
- Unit tests: 85 test files / 654 tests passing
- Build: production build passing (47 route entries including `/academic/grading`, `/academic/marks`, `/lists/attendances`, `/staff-attendance`, `/attendance-reports`, `/attendance-follow-up`, `/teacher`, and `/admin`)
- Live database: migrations `0000`–`0014` applied; backfill verified on the configured PostgreSQL database with two active schools (`EDUSYNC23`, `GREENWOOD`), all six school-scoped roles (`admin`, `accounts`, `class_teacher`, `teacher`, `student`, `parent`) present in each seeded school, all non-super-admin users school-scoped with usernames, and no unexpected null `school_id` values in school-owned tables; no live Super Admin account exists until bootstrap env vars are provided

## Known Blockers / Open Items

- **Live auth/manual browser flow:** login, school-managed password flows, and academic/student/teacher/parent management forms are implemented and unit-tested; end-to-end manual browser verification is still pending.
- **Super Admin bootstrap:** no live Super Admin account exists locally until `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` are supplied and the seed is rerun.
- **Student/parent username format:** parent logins now use a centralized placeholder format (`parent.<name-slug>.<random-hex>@<school-code>.parents.edusync23.local`) with per-school collision retry; finalize the exact production format later. Student login generation remains pending.
- **Mock data:** remaining non-academic list pages (fees, etc.) still use `lib/data.ts` mock data until later phases replace them; the exams, grading, and marks entry pages are now database-backed.

## Implemented Features

### Database foundation

- `drizzle.config.ts`, `lib/db/index.ts` (server-only PG/Drizzle client), validated `lib/env.ts`.
- Schemas for auth, academics, people, attendance (including staff attendance, absence alerts, and parent contact logs), examinations, fees, communication, routine, class assignments, schools, school holidays, and audit tables (36 tables).
- Multi-school foundation: `schools` (unique code, status, contact/branding details, configurable working days defaulting to Mon–Fri) and `school_holidays`; `school_id` columns with cascade foreign keys and indexes on all school-owned tables; nullable/global `school_id` on users and audit logs; school-scoped composite uniqueness including `(school_id, username)` and `(school_id, email)`; school-scoped domain constraints and indexes across academics, people, attendance, exams, fees, and routines.
- Migration `0008` creates the multi-school schema, inserts the default **EduSync 23 Demo School** (`EDUSYNC23`), and backfills existing records and usernames from email.
- Migration `0009` expands the `user_role` enum to `super_admin`, `admin`, `accounts`, `class_teacher`, `teacher`, `student`, and `parent` while preserving existing role data; applied live.
- Migration `0010` adds the `users_school_membership_check` constraint enforcing that `super_admin` is global (`school_id IS NULL`) and every other user belongs to exactly one school (`school_id IS NOT NULL`); applied live.
- Migrations generated in `drizzle/`; idempotent `lib/db/seed.ts` plus `db:seed` script, updated to seed multiple schools (the default **EduSync 23 Demo School** `EDUSYNC23` and demo school `GREENWOOD`) with all roles and linked teacher/student/parent records, keep the default-school admin as school `admin`, accept `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` and `SEED_DEMO_PASSWORD` overrides with production safety guards, and bootstrap a global `super_admin` when `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` are set (using `SUPER_ADMIN_SCHOOL_ID`, default `PLATFORM`).

### Authentication and authorization

- `auth.ts` Auth.js config: Drizzle adapter, credentials provider using the extracted testable `lib/auth/authorize.ts` (`authorizeCredentials`) with bcrypt verification, 7-day JWT sessions, `id`/`role`/`schoolId`/`username` claims.
- Credentials sign-in uses **School ID + username + password**: normal school IDs resolve an active school by globally unique code and match a non-super-admin user within that school; the reserved platform School ID matches an active global `super_admin` with a null `school_id`.
- `/sign-in` branded page, accessible client form with School ID/username/password fields, validated server action, safe callback URL handling, generic error states.
- Sign-out server action and accessible user dropdown menu.
- `lib/auth/session.ts`: `requireUser`, `requireRole`, role guard helpers.
- `lib/auth/roles.ts`, `lib/auth/redirect.ts`, and `lib/auth/proxy.ts` support all seven roles, including `/super-admin` and `/accounts` dashboards, with role labels.
- `lib/auth/school-id.ts`: School ID/username normalization helpers and reserved platform School ID checks; env validation for optional Super Admin bootstrap variables.
- `proxy.ts` for Next.js 16 request interception with pure decision logic in `lib/auth/proxy.ts`.
- Role dashboards and redirects: `/super-admin`, `/admin`, `/accounts`, `/teacher` (class teacher + teacher), `/student`, `/parent`, `/dashboard`, and session-aware root redirect.
- Existing staff pages allow `class_teacher` read access alongside `admin` and `teacher`, while staff management mutations remain admin-only.
- `/profile` read-only profile (including username) and `/settings` school-managed password guidance (self-service password changes disabled; see T6.5.6).
- Unit tests for auth validation, School ID normalization, roles, redirects, proxy logic, env validation, session guards, and sign-in action.

### Tenancy and school context (T6.5.3)

- `lib/schools/access.ts`: pure school access resolution and guards — non-super-admin users can only resolve/access their session school and cross-school requests raise `CROSS_SCHOOL_ACCESS`; `super_admin` can target any valid school UUID; actors without school membership are rejected.
- `lib/schools/scope.ts`: `createSchoolScope` helper provides school-filtered Drizzle conditions (`condition`), record ownership checks (`assertRecord`), and insert/update value scoping (`values`) that always overrides `schoolId`.
- `lib/schools/context.ts`: `requireSchoolContext` (pages), `requireSchoolActionContext` (actions), and `getOptionalSchoolContext` resolve the active school row, enforce active school status, and build a per-request `SchoolScope`. Non-super-admin users are confined to their session school; `super_admin` uses the `edusync_active_school` cookie, redirecting to `/super-admin` when no usable active school is selected.
- Active-school switcher in the dashboard top bar for `super_admin`, backed by `setActiveSchoolAction`/`clearActiveSchoolAction` with active-school validation, httpOnly cookie storage, and safe return-path handling.
- `/access-denied` page plus unit tests for school access helpers, scope helpers, context resolution, switcher actions, and DB membership constraint.

### Super Admin school management (T6.5.4)

- `lib/schools/validation.ts`: Zod schemas for normalized School IDs, school details/contact fields, create/update school, active/suspended status transitions, school Administrator/Accounts onboarding with password confirmation, and Administrator password changes.
- `lib/schools/guards.ts`: shared `requireSuperAdmin` guard (non-super-admin and guest callers rejected); active-school switcher actions now reuse it.
- `lib/schools/management-queries.ts`: cross-school overview aggregates and per-school user/admin/accounts counts; school detail with staff accounts; global and per-school append-only audit history with actor/school joins.
- `lib/schools/management-actions.ts`: Super Admin only create/edit school, suspend/reactivate school with status transition history, onboard school Administrators and Accounts users (normalized username/email, hashed passwords, per-school uniqueness checks), and change Administrator passwords only (target query restricted to `admin` role). All mutations use transactions with explicit target-school audit logs and revalidate the Super Admin layout.
- Super Admin UI: `/super-admin` cross-school overview with stats, active-school banner, schools summary, and recent history; `/super-admin/schools` searchable/filterable school management table with create/edit/suspend controls; `/super-admin/schools/[id]` detail with contact profile, staff account table, onboarding dialogs, Administrator password change, and school history; `/super-admin/history` global audit log. Sidebar adds a Super Admin section for Schools and Global history and fixes root dashboard active-link matching.
- Shared `components/shared/FormDialog.tsx` extracted from the academic dialog wrapper and reused by school management dialogs; `AuditLogTable` and status/action helpers provide the history and display UI.
- Tests: validation, guard authorization, action validation/authorization, duplicate and uniqueness handling, status transitions, Administrator-only password reset, school-scoped audit logging, and invalid-ID query guards; read-only live queries verified against the configured Neon database.

### School-scoped module retrofit and guest preview (T6.5.5)

- `lib/env.ts` / `.env.example`: added validated `GUEST_PREVIEW_SCHOOL_CODE` (normalized uppercase, defaults to the demo school `EDUSYNC23`, must differ from the platform School ID).
- `lib/schools/context.ts`: guests resolve exclusively to the designated active preview school regardless of cookies/requested IDs; added `isGuest`, `ScopedActor`, `toScopedActor`, and `requireSchoolRoleContext` for page-level role + active-school guards.
- `lib/academic/access.ts`, `lib/students/access.ts`, `lib/teachers/access.ts`: managers now allow `admin` or `super_admin` in the active school, return `null` for read-only guest mutations, and expose shared view/directory role lists.
- `lib/academic/actions.ts`: every session/class/section/subject/assignment/routine mutation and audit log is scoped to the active school with school-local uniqueness/conflict checks and cross-school target validation.
- `lib/academic/queries.ts`, `lib/students/queries.ts`, `lib/teachers/queries.ts`: all reads and related joins filter by school, with invalid-ID guards preserved; every page caller passes the active `schoolId`.
- `lib/students/actions.ts` and `lib/teachers/actions.ts`: creation/update/status flows scope email, admission/employee ID, auto-number generation, referenced class/section checks, user/student/teacher rows, and audit logs to the active school.
- Pages: academic, student, teacher, and database-backed list pages use `requireSchoolRoleContext`, allow `super_admin` management within the active school, and keep teachers/guests read-only; remaining mock/placeholder list and role dashboards require school context for all seven roles.
- Dashboard/navigation: `/admin` now renders real school-scoped summary counts, role dashboards identify the active school, the top bar shows the active school for every signed-in/guest role, guest banner names the preview school, and the sidebar directory visibility matches all seven roles.
- Tests: added guest-preview env/context coverage, role-access matrix checks, and school-scoping mutation tests; updated query tests for school IDs. Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (37 files / 213 tests), and production `pnpm build`.

### Central permission matrix and server-side guards (T6.5.6)

- Added `lib/auth/permissions.ts`: a typed, centralized `PERMISSION_DEFINITIONS` matrix with `can()`, `canAny()`, `canAll()`, `permissionsForActor()`, `rolesWithPermission()`, `getGuestPreviewPermissions()`, and `PermissionDeniedError`. It covers platform schools/history, school dashboards, academic/student/teacher/parent modules, attendance/staff attendance/absence alerts/parent contact, draft/published results and publication, read-only Admin finance vs Accounts mutations, receipts, account provisioning, password hierarchy (Admin changes school users, Super Admin changes Admins, self-service disabled), append-only history (no update/delete for any role), and guest read-only behavior.
- Added `lib/auth/guards.ts` (`requirePermission`, `requirePermissionOrThrow`) and `requireSchoolPermissionContext` / `requireSchoolPermissionActionContext` in `lib/schools/context.ts`; refactored `requireSuperAdmin` to check the permission matrix and applied the specific Admin-password permission to `changeAdminPasswordAction`.
- Refactored academic/student/teacher access helpers, all dashboard/academic/student/teacher/list/profile/settings/super-admin pages, and shared menu visibility to use `can()` or permission guards instead of role lists. Guest preview inherits only read-only permissions; all write permissions are denied.
- Disabled self-service password change in the settings page and server action (`account.password.change_self` has no grant), replacing the form with school-managed password guidance and removed the unused self-service form component.
- Tests: added `test/permissions.test.ts` and `test/auth-guards.test.ts`, expanded role-access, school-context, and super-admin guard tests; verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (39 files / 232 tests), and production `pnpm build`.

### Multi-school seed, backfill verification, and regression coverage (T6.5.7)

- `lib/auth/authorize.ts`: extracted credentials authorization from `auth.ts` into an exported, testable `authorizeCredentials` helper while preserving active-school lookup, reserved platform School ID resolution for global `super_admin`, active/password checks, and school-scoped username matching.
- `lib/db/seed.ts`: idempotently seeds the default `EDUSYNC23` school and demo `GREENWOOD` school with school admins plus `accounts`, `class_teacher`, `teacher`, `student`, and `parent` role users and linked teacher/student/parent records, class/section/subject/enrollment data; supports `SEED_DEMO_PASSWORD` with production guards and idempotent upserts. Re-ran `pnpm db:seed` twice against the live database and verified all seeded role logins.
- Live database backfill verification: confirmed 11 migrations (`0000`–`0010`) applied, all non-super-admin users have a school and username, the default school ID is backfilled, no school-owned table has unexpected null `school_id` values, and no duplicate `(school_id, username)` rows exist.
- Regression tests: added `test/auth-authorize.test.ts` (per-school username resolution, inactive/unknown school rejection, cross-school isolation, platform/Super Admin resolution, invalid input, inactive/passwordless/wrong-password rejection), `test/password-authority.test.ts` (Admin vs Super Admin password permissions, Admin-password action denial by non-Super-Admins/guests, self-service disabled for all roles/guests), `test/school-isolation-regression.test.ts` (every non-super-admin role confined to its school, Super Admin cross-school access with invalid-ID guards, `(school_id, username)` and unique `schools.code` schema assertions, guest preview read-only permissions), and expanded guest preview scope assertion in `test/school-context.test.ts`.
- Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (42 files / 252 tests), and production `pnpm build`.

### School-managed account provisioning (T6.5.8)

- `lib/schools/account-queries.ts`: school-scoped account listing for all non-super-admin school users, ordered by role/name with serialized timestamps.
- `lib/schools/account-actions.ts`: permission-guarded school actions for Admin/Super Admin account provisioning — create an `accounts`-role user in the active school with normalized per-school unique username/email checks and hashed password, remove only `accounts`-role users in the active school (hard delete preserving audit history), and change passwords for non-Administrator school accounts (staff, student, parent, accounts) while rejecting Administrator targets (Super Admin-only path remains `changeAdminPasswordAction`). All actions write append-only school audit logs (`accounts_user.created`, `accounts_user.removed`, `school_user.password_changed`) without passwords/hashes.
- `lib/schools/validation.ts`: added `createAccountsUserSchema` (no role/school override fields), `changeSchoolUserPasswordSchema`, and `removeAccountsUserSchema`; shared password-confirmation validator.
- `/users` school account management page and `components/schools/SchoolAccountsManager.tsx`: searchable/filterable account table with role/status filters, Add Accounts user dialog, Change password dialog for non-Administrator accounts, remove Accounts user confirmation, Administrator read-only notice, and school-managed password guidance (no self-service changes, email reset, or forced first-login change).
- Navigation/admin dashboard: added "School accounts" menu entry under School Management and a "Manage school accounts" admin dashboard link; added audit action labels for account create/remove/password-change events.
- Tests: added `test/school-account-actions.test.ts` (permission guards, validation, school-scoped creation, duplicate checks, accounts-only removal, password changes across all permitted roles, Administrator denial, cross-school denial, safe audit metadata) and `test/school-account-queries.test.ts`; expanded validation tests. Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (44 files / 269 tests), production `pnpm build`, and live query/permission checks against the configured database.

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

### Student management (Phase 5)

- `/students`: admin/teacher student management page with database-backed `DataTable`; admins can register students and edit profile/admission/class placement details, while teachers/guests have read-only access.
- Registration creates a `student` user account with bcrypt-hashed password plus a `students` record; admission date drives automatic admission number generation (`ADM-YYYY-NNNN`) when left blank, and manually supplied admission numbers are normalized and checked for uniqueness. Email and admission-number conflicts return field errors.
- Zod validation in `lib/students/validation.ts` covers names, email format/normalization, password strength and confirmation, admission numbers, valid dates, date-of-birth vs admission-date ordering, and section/class relationship rules.
- Student edit allows updating name, email, admission number, class/section, dates, phone, and address with unique checks and audit log entries (`student.created`, `student.updated`).
- `/students/[id]`: profile page with academic summary (current class, section, academic session, class teacher, subject-teacher-assigned subjects, weekly lesson count), personal/admission details, portal account status, and admin-only enrollment status controls.
- Enrollment status management: active/inactive/graduated/transferred via confirmation dialogs, updates student status and enables/disables the linked user account, records `student.status_changed` audit logs, and returns not-found for invalid/missing student IDs.
- `/lists/students`: replaced the mock table with a database-backed directory featuring search, class/section/status filters, sorting, pagination, loading skeleton, and route error boundary; profile links are shown to admins/teachers.
- Sidebar navigation adds a Student Management section with Manage students for admins and teachers.

### Teacher management (Phase 6)

- `/teachers`: admin/teacher teacher management page with database-backed `DataTable`; admins can register and edit teachers, while teachers/guests have read-only access.
- Registration creates a `teacher` user account with bcrypt-hashed password plus a `teachers` record; joining date drives automatic employee ID generation (`TCH-YYYY-NNNN`) when left blank, and manually supplied employee IDs are normalized and checked for uniqueness. Email and employee-ID conflicts return field errors.
- Zod validation in `lib/teachers/validation.ts` covers names, email format/normalization, password strength and confirmation, employee IDs, joining dates, and optional phone, address, and qualification details.
- Teacher edit allows updating name, email, employee ID, joining date, qualification, phone, and address with unique checks and audit log entries (`teacher.created`, `teacher.updated`).
- `/teachers/[id]`: profile page with employment and contact details, portal account status, and class-teacher and subject-teacher assignments grouped by current class, section, and academic session.
- Employment status management: active/inactive/on_leave via confirmation dialogs, updates the teacher status and enables/disables the linked user account, records `teacher.status_changed` audit logs, and returns not-found for invalid/missing teacher IDs.
- `/lists/teacher`: replaced the mock teacher table with a database-backed directory featuring search, status/class-role/subject-role filters, subject badges, sorting, pagination, loading skeleton, and route error boundary; profile and management links are shown to admins/teachers.
- Sidebar navigation adds a Teacher Management section with Manage teachers for admins and teachers.

### Parent management (T7.1)

- `lib/parents/identity.ts`: centralized parent login generator with a placeholder school-scoped format (`parent.<parent-name-slug>.<random-hex>` and `<username>@<school-code>.parents.edusync23.local`), name/code normalization, bounds protection, and random hex suffixes. The exact format remains easy to finalize later.
- `lib/parents/validation.ts`: Zod parent profile validation (full name, optional phone/occupation/address) and initial password strength/confirmation validation.
- `lib/parents/access.ts`: permission-backed access helpers (`canManageParents`, `requireParentManager`) and guest/read-only messages; only signed-in `admin`/`super_admin` users manage parents, while staff roles with `parent.directory.view` (including teachers and class teachers) can view all parents in the active school.
- `lib/parents/actions.ts`: `createParentAction` creates a scoped `parent` user account plus linked `parents` profile inside the active school in one transaction, hashes the Admin/Super Admin-set initial password, retries generated username/email collisions within the school, records a `parent.created` audit log without password/hash data, and succeeds with the generated username for sharing.
- `lib/parents/queries.ts`: `getParentsWithDetails(schoolId)` returns school-scoped parent profiles, generated logins, and grouped linked student summaries; invalid school IDs short-circuit without querying.
- `/parents` page and `components/parents/ParentsManager.tsx`: database-backed parent management/directory surface with searchable/sortable `DataTable`; admins and super admins can add parents through a dialog, while teachers and other permitted staff see a read-only notice and all parents in their school.
- Navigation/admin dashboard: added a Parent Management sidebar section with Manage parents and an admin dashboard link to `/parents`; added the `parent.created` audit action label.
- Tests: added `test/parent-identity.test.ts`, `test/parent-domain.test.ts`, `test/parent-access.test.ts`, `test/parent-actions.test.ts`, and `test/parent-queries.test.ts` covering normalization, validation, role access, guest denial, school scoping, generated login/email creation and collision retry, audit logging, and linked-child grouping. Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (49 files / 292 tests), production `pnpm build`, and a read-only live database query confirming seeded parent/child data.

### Parent directory (T7.2)

- Replaced the mock `/lists/parents` page and removed `components/shared/ParentsTable.tsx` plus `parentsData` from `lib/data.ts`.
- `components/parents/ParentsDirectoryTable.tsx`: database-fed `DataTable` showing parent name/login/email, linked students (with admission numbers and primary marker), phone, occupation, address, and account status; URL-driven search, sorting, page size, and pagination plus status, link-status, and primary-guardian filters.
- `/lists/parents` page guarded by `parent.directory.view` and scoped to the active school through `getParentsWithDetails`, with a Manage parents link and loading skeleton/route error boundary; admins, super admins, class teachers, and teachers can view, while accounts/students/parents are denied.
- Tests: added `test/parent-directory.test.tsx` covering pagination, URL search/filter behavior across linked-child data, and filter updates; verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (50 files / 295 tests), and production `pnpm build`.

### Parent-student links (T7.3)

- `lib/db/schema/people.ts` + migration `0011`: added school-scoped unique index `student_parents_student_unique` on `(school_id, student_id)` so each child can have exactly one linked parent/guardian account, while a parent may link multiple children.
- `lib/parents/validation.ts`: added `linkParentStudentSchema` (parent, student, relationship, primary flag) and `unlinkParentStudentSchema`; `lib/parents/display.ts` centralizes relationship labels/options.
- `lib/parents/actions.ts`: added permission-guarded `linkParentStudentAction` and `unlinkParentStudentAction`. Both run in transactions scoped to the active school, validate that parent and student belong to that school, enforce the one-parent-per-child rule with a friendly field error and unique-violation fallback, and append `parent.link.created` / `parent.link.removed` audit logs (no password or sensitive data). Link/unlink revalidates `/parents`, `/lists/parents`, `/students/[id]`, and `/parent`.
- `lib/parents/queries.ts`: added school-scoped `getUnlinkedStudentsForParentLink` for the link dialog, and audit labels in `lib/schools/display.ts`.
- `components/parents/ParentsManager.tsx` and `/parents`: admins/super admins can link an unlinked student to any parent in their school, see relationship/primary details for linked children, and unlink a child after confirmation; teachers remain read-only.

### Parent and student portals (T7.4–T7.5)

- `lib/portal/queries.ts`: school- and relationship-scoped portal data queries: own parent profile, linked children list, per-child portal record with verified parent-child link, own student record resolution, and receipt authorization by role (`student` own account, `parent` verified linked child, `admin`/`accounts`/`super_admin` active school). Results and marks always join `exams` with `status = "published"`; attendance, fees, and payments filter by active `schoolId` and the target student.
- `lib/portal/display.ts`: shared labels/badge variants for attendance, exam results, fees, and payment methods, plus portal currency formatting.
- `/parent` and `/parent/children/[studentId]`: parent portal showing own profile and linked children overview cards with attendance/published-results/fee summaries, and full child detail pages containing attendance, published results, subject marks, fees, payments, and receipt links. Unlinked/cross-school child IDs return 404.
- `/student`: student portal showing own profile plus attendance, published results, subject marks, fees, payments, and receipt links.
- `/receipts/[id]`: permission-guarded receipt page (`finance.receipt.download`) with shared authorized receipt lookup; unauthorized family/school IDs return 404.
- `components/portal/*`: reusable portal profile cards, child overview cards, and portal sections shared by parent child and student pages.

### Portal access-control tests (T7.6)

- `test/parent-link-actions.test.ts`: covers guest/role denial, validation, cross-school parent/student rejection, one-parent-per-child duplicate messages and unique-violation fallback, transactional audit logging, school-scoped queries, unlink behavior, and missing links.
- `test/portal-queries.test.ts`: verifies invalid-ID short-circuits, school/student scoping on every portal query, published-results-only filtering for results and marks, sibling isolation for unlinked children and receipts, student own-account-only receipt access, parent receipt access through verified links only, invalid-role denial, and cross-school denial.
- Updated `test/people-schema.test.ts` and `test/multi-school-schema.test.ts` for the `student_parents_student_unique` constraint; expanded `test/parent-domain.test.ts` and `test/parent-queries.test.ts` for link validation, relationship labels, and unlinked-student selection.
- Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (52 files / 321 tests), production `pnpm build` (including `/parent/children/[studentId]` and `/receipts/[id]`), and live `pnpm db:migrate` applying migration `0011` successfully.

### Student attendance marking (T8.1)

- `lib/attendance/validation.ts`: Zod schemas for attendance statuses (`present`, `absent`, `late`, `excused`), optional remarks (max 300 characters), class/section/date/entries payload (1–500 entries), and duplicate-student rejection per day.
- `lib/attendance/display.ts`: centralized attendance status labels, options, and badge variants; `lib/portal/display.ts` now re-exports these shared helpers.
- `lib/attendance/access.ts`: `canMarkStudentAttendance` (class_teacher/admin/super_admin), `canCorrectStudentAttendance` (admin/super_admin), and `requireStudentAttendanceMarker` returning `null` for read-only guests, throwing `PermissionDeniedError` for unauthorized roles, and returning a school-scoped actor plus active school for valid markers.
- `lib/attendance/queries.ts`: `getAttendanceSectionOptions(schoolId, user)` lists active-school sections for admins/super admins and only class-assignment sections for class teachers; `getAttendanceRoster` returns active students in a school/class/section for a date with any existing attendance left-joined, with invalid UUID/date short-circuits.
- `lib/attendance/actions.ts`: `markStudentAttendanceAction` validates the payload, verifies class/section and active students belong to the active school, enforces assigned class-teacher class/section scope while allowing admin/super_admin override, blocks non-admin overwrites of recorded attendance, supports admin/super_admin corrections, inserts/updates attendance transactionally, appends `attendance.marked` / `attendance.corrected` audit logs, converts unique violations (`23505`) into duplicate-prevention errors, and revalidates attendance and portal paths.
- `components/attendance/AttendanceRosterForm.tsx`: roster table with per-student status/remarks controls, class-teacher existing rows read-only, admin/super-admin corrections editable, guest preview fully read-only, inline/toast feedback, and safe entries payload generation.
- `/lists/attendances`: replaced the placeholder with a real attendance workspace with class/section/date GET filtering, roster header and counts, empty states, loading skeleton, and route error boundary; non-marking roles see a read-only notice.
- `lib/schools/display.ts`: added `attendance.marked` and `attendance.corrected` audit action labels.
- Tests: added `test/attendance-access.test.ts`, `test/attendance-actions.test.ts`, `test/attendance-queries.test.ts`, and `test/attendance-roster-form.test.tsx` covering role permissions, guest read-only behavior, validation, class-teacher assignment enforcement, admin/super-admin overrides and corrections, duplicate prevention including unique-violation fallback, audit logging, school scoping, and roster UI states.
- Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (56 files / 351 tests), and production `pnpm build` (including `/lists/attendances`).

### Staff attendance (T8.2)

- `lib/db/schema/attendance.ts` + migration `0012`: added school-scoped `staff_attendance` table keyed by `(school_id, user_id, date)` for all school staff roles, with status, remarks, recorder, timestamps, uniqueness, and indexes.
- `lib/attendance/roles.ts` and `lib/attendance/access.ts`: centralized attendable staff roles (`admin`, `accounts`, `class_teacher`, `teacher`), self-mark and correction/on-behalf permission helpers, and guest read-only/role messages.
- `lib/attendance/validation.ts`: staff self-mark and on-behalf/correction Zod schemas sharing attendance status, date, and remark bounds.
- `lib/attendance/staff-actions.ts`: self check-in action restricting duplicate self marks and recording `staff_attendance.marked`; admin/super-admin on-behalf marking and correction action with previous-value audit logs (`staff_attendance.marked` / `staff_attendance.corrected`), unique-violation handling, school-scoped active staff validation, and path revalidation.
- `lib/attendance/staff-queries.ts`: active school staff directory options, school-scoped staff attendance history with staff/date/status filters and limit clamping, and own-date lookup with invalid identifier short-circuits.
- `/staff-attendance` page and `components/attendance/StaffAttendanceForms.tsx`: self check-in form, admin/super-admin on-behalf/correction form, today status, school or own history table, guest read-only preview, and navigation entry.
- `lib/schools/display.ts`: added `staff_attendance.marked` and `staff_attendance.corrected` audit action labels.
- Tests: added `test/staff-attendance-access.test.ts`, `test/staff-attendance-actions.test.ts`, and `test/staff-attendance-queries.test.ts`; updated attendance schema coverage. Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (59 files / 376 tests), production `pnpm build` (43 routes), and live migration `0012`.

### Attendance history and reports (T8.3)

- `lib/attendance/report-queries.ts`: school- and role-scoped attendance report queries: full-school report scope for admins/super admins/accounts, class-assignment scope for class teachers, subject-assignment scope for teachers, and self-only staff history for non-admin roles; scoped student options; filtered student attendance records (date range, class, section, student, status) with joined class/section/recorder details; staff report reuse with forced own-staff scope; status summaries and invalid-identifier short-circuits.
- `/attendance-reports` page: GET-filtered report workspace with student/staff report switch, date range, class, section, student, staff, and status filters, summary cards, responsive history tables, empty states, and scoped filter options sourced from the query layer.
- Added "Attendance reports" navigation entry for roles with `attendance.report.view`.
- Tests: added `test/attendance-report-queries.test.ts` covering status summaries, invalid short-circuits, full/class-teacher/teacher scope, student option scoping, filtered student/staff queries, limit clamping, forced own-staff scope, and cross-school exclusion; verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (60 files / 392 tests), and production `pnpm build` (44 routes).

### Absence alerts (T8.4)

- `lib/db/schema/attendance.ts` + migration `0013`: added `attendance_alert_rule` enum (`consecutive`, `monthly`) and school-scoped `attendance_alerts` table recording student, assigned recipient class teacher, class/section snapshot, rule, month, threshold, absence count, trigger date, and read timestamp, with unique `(school_id, student_id, rule, month)` deduplication and recipient/read/student/created indexes.
- `lib/attendance/school-days.ts`: pure school-day helpers for ISO date parsing/shifting, month windows, configured working days, holidays, expected-day checks, previous/next expected school day traversal, and consecutive/monthly absent school-day counting that skips weekends/holidays and ignores unmarked days.
- `lib/attendance/absence-alerts.ts`: transactional alert engine that resolves the student's active-school class teacher recipient, loads the school working-days and `school_holidays` configuration, reads month/lookback attendance, and inserts separate consecutive/minute-threshold alerts with `onConflictDoNothing` dedupe and `attendance.absence_alert.created` audit logs. Wired into `markStudentAttendanceAction` for absent entries within the save transaction.
- `lib/attendance/alert-actions.ts`: permission-guarded read/unread action (`attendance.absence_alert.view`, guest read-only, class teachers restricted to alerts assigned to them, admin/super admin override in the active school).
- `lib/attendance/alert-queries.ts`: school-scoped alert query for class teachers (assigned recipient only) and admins/super admins (school-wide), with unread-only filtering and limit clamping; `lib/attendance/display.ts` adds rule/month formatters and `lib/schools/display.ts` adds the audit label.
- `components/attendance/AttendanceAlertsPanel.tsx`: read/unread alert panel with unread count, rule/month/absence details, mark read/unread controls, empty state, and guest read-only mode; wired into the teacher dashboard for class teachers and the admin dashboard school-wide. Guest previews stay read-only.
- Tests: added `test/attendance-school-days.test.ts`, `test/absence-alerts.test.ts`, `test/attendance-alert-queries.test.ts`, `test/attendance-alert-actions.test.ts`, and `test/attendance-alerts-panel.test.tsx`; updated schema and attendance-action integration tests. Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (65 files / 429 tests), production `pnpm build`, and live migration `0013`.

### Parent contact follow-up (T8.5)

- `lib/db/schema/attendance.ts` + migration `0014`: added `attendance_parent_contact_method` enum (`call`, `sms`, `meeting`, `other`) and append-only `attendance_parent_contacts` table storing school, student, optional linked parent/alert references, method, contacted timestamp, note, and recording staff user, with school/student/parent/alert/created indexes.
- `lib/attendance/validation.ts`: added parent contact method constants/type, note length cap, and `logParentContactSchema`; `lib/attendance/display.ts` adds method labels/options, formatter, and optional `tel:` link normalization; `lib/attendance/access.ts` adds guest/role messages and permission helpers, and `lib/schools/display.ts` adds the `attendance.parent_contact.logged` label.
- `lib/attendance/parent-contact-queries.ts`: role/school-scoped active student contact directory and student detail query with linked parent name/relationship/phone and descending communication history; class teachers are restricted to students in assigned class sections via class-assignment/teacher joins while admins and super admins see the active school.
- `lib/attendance/parent-contact-actions.ts`: permission-guarded `logParentContactAction` (`attendance.parent_contact.log`) validates input, resolves the active-school student and linked parent server-side, enforces class-teacher assignment ownership (and alert recipient ownership when an alert is referenced), allows admin/super-admin override, inserts the contact attempt, appends an audit log, revalidates follow-up/report/dashboard paths, and rejects guest writes.
- `/attendance-follow-up` page + `components/attendance/ParentContactForm.tsx`: server-rendered student follow-up directory and student detail with stored parent phone and optional `tel:` links, manual contact method/note form for signed-in staff, communication history timeline, back navigation, empty/out-of-scope states, and read-only guest mode.
- Links added from the absence alert panel ("Contact parent") and attendance report student rows to the selected student's follow-up page, plus teacher/admin dashboard actions and a permission-filtered sidebar navigation entry.
- Tests: added `test/attendance-parent-contact-queries.test.ts`, `test/attendance-parent-contact-actions.test.ts`, `test/attendance-parent-contact-form.test.tsx`, and `test/attendance-display.test.ts`; updated schema, alert-panel, and follow-up link coverage. Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (69 files / 456 tests), production `pnpm build`, and live migration `0014`.

### Attendance statistics (T8.6)

- `lib/attendance/statistics.ts`: pure status-count summarization/merge helpers with present-rate rounding plus role-scoped query functions: school-wide student/staff counts for admin/accounts/super admin in the active school, assigned-section student counts and self staff counts for class teachers/teachers (reusing report section scope), own-account student attendance counts, linked-child parent attendance totals, and platform-wide per-school aggregation for super admin.
- `components/attendance/AttendanceStatisticsPanel.tsx`: reusable server-rendered statistics cards and panels for student/staff metric grids, personal summaries, linked-child parent summaries, and a super-admin per-school attendance table with student/staff record breakdowns and rates.
- Dashboard integration: `/admin` and `/accounts` show school-wide student/staff attendance statistics; `/teacher` shows assigned-section student statistics and the signed-in teacher's own staff attendance; `/student` shows own personal attendance summary; `/parent` shows linked-child attendance summaries and overall rate; `/super-admin` shows platform-wide attendance totals and per-school rows.
- Tests: added `test/attendance-statistics.test.ts` covering summary helpers, invalid/role short-circuits, full-school staff/admin/accounts/super-admin scope, class-teacher/teacher assigned-section and self-staff scope, no-section fallback, student own-only scope, parent linked-child aggregation, platform per-school aggregation, and cross-school exclusion; added `test/attendance-statistics-panel.test.tsx` for rendered summaries/empty states/links. Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (71 files / 473 tests), and production `pnpm build`.

### Attendance permission and notification tests (T8.7)

- Hardened attendance scoping: `getAttendanceSectionOptions` now returns no sections for unsupported roles and rejects invalid class-teacher identifiers; `getAttendanceReportSections` rejects invalid scoped user IDs; `getStaffAttendanceReport` now denies `student` and `parent` roles instead of treating them as self-scoped staff.
- Added `test/attendance-permission-notifications.test.ts` covering the full attendance permission matrix across all roles and guest preview (including read-only guest denial of every attendance write), student/parent read-only restrictions, explicit cross-school denial for every school-scoped role, and super-admin active-school switching.
- Expanded existing regression suites: admin/super-admin student attendance marking and correction overrides, admin/super-admin staff attendance on-behalf marking and correction, and unmarked expected school days breaking consecutive streaks and never counting as absences. Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (72 files / 495 tests), and production `pnpm build`.

### Examination management (T9.1)

- `lib/auth/permissions.ts`: added non-read-only `exam.manage` permission for `admin` and `super_admin` only; `exam.view` remains read-only for all roles.
- `lib/exams/validation.ts`: Zod schemas for examination creation/update (session, name, optional description/dates, management statuses, date-order check) and exam schedules (exam/class/subject, exam date, optional start time/duration/room, required integer max/passing marks with passing-not-above-max validation).
- `lib/exams/access.ts`: `canManageExams` and `requireExamManager` guard returning `null` for guest preview, enforcing `exam.manage` for mutations, and exposing only a school-scoped actor.
- `lib/exams/queries.ts` + `lib/exams/types.ts`: school-scoped `getExamsWithSchedules` with full active-school visibility for admin/super_admin/accounts, assigned-class visibility via class or subject assignments for class_teacher/teacher, own-class visibility for students, linked-children class visibility for parents, schedule counts, invalid UUID short-circuits, and guest-preview read access.
- `lib/exams/actions.ts`: transactional `createExamAction`, `updateExamAction`, `deleteExamAction`, `createExamScheduleAction`, `updateExamScheduleAction`, and `deleteExamScheduleAction` with active-school checks on every referenced record, duplicate exam-name and exam/class/subject schedule prevention with unique-violation fallback, published-exam modification locks, session-change blocking once schedules exist, class/session consistency checks, append-only audit logs (`exam.created/updated/deleted`, `exam_schedule.created/updated/deleted`), and path revalidation.
- `lib/exams/display.ts` + `lib/schools/display.ts`: exam status labels/badge variants, date-range/time formatting, time-input normalization, and audit action labels.
- `components/exams/ExamsManager.tsx` and `/lists/exams`: replaced the mock exam table with a DB-backed examination and schedule workspace with separate examinations/schedules tabs, searchable/filterable/sortable tables, create/edit dialogs, delete confirmations, read-only messaging, audited manager actions, loading/error boundaries, and removed unused mock `ExamTable`/`examsData`.
- Tests: added `test/exam-access.test.ts`, `test/exam-domain.test.ts`, `test/exam-queries.test.ts`, and `test/exam-actions.test.ts`; expanded `test/permissions.test.ts` for `exam.manage`/`exam.view` across all roles and guest preview. Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (76 files / 559 tests), and production `pnpm build`.

### Grading scale configuration (T9.2)

- `lib/auth/permissions.ts`: added read-only `grading.view` for all roles and non-read-only `grading.manage` for `admin` and `super_admin` only; guest preview retains read-only grading visibility.
- `lib/grading/validation.ts`: Zod schemas for grading scales (trimmed name, active flag) and grade bands (grading scale, trimmed grade label, 0–100 percentage range with maximum-not-below-minimum check, optional 0–100 grade point).
- `lib/grading/access.ts`: `canManageGrading` and `requireGradingManager` guard returning `null` for guest preview, enforcing `grading.manage` for mutations, and exposing only a school-scoped actor.
- `lib/grading/queries.ts` + `lib/grading/types.ts`: school-scoped `getGradingScalesWithBands` returning active-first scales with band counts and grade bands ordered by grading scale and descending minimum percentage (joined through school-scoped grading scales), with invalid UUID short-circuits.
- `lib/grading/actions.ts`: transactional `createGradingScaleAction`, `updateGradingScaleAction`, `activateGradingScaleAction`, `deleteGradingScaleAction`, `createGradeBandAction`, `updateGradeBandAction`, and `deleteGradeBandAction` with active-school checks on every referenced scale/band, duplicate scale-name and grade-label prevention with unique-violation fallback, inclusive range-overlap prevention within a scale (excluding the edited band), single-active-scale enforcement when activating/creating/updating with active enabled, append-only audit logs (`grading_scale.created/updated/activated/deleted`, `grade_band.created/updated/deleted`), and path revalidation.
- `lib/grading/display.ts` + `lib/schools/display.ts`: percentage/range and grade-point formatters plus grading audit action labels.
- `components/grading/GradingScalesManager.tsx`, `/academic/grading`, loading/error routes, and sidebar navigation: DB-backed grading scale and grade band tabs with searchable/filterable/sortable tables, create/edit dialogs, delete confirmations, scale activation control, read-only messaging, and empty states.
- Tests: added `test/grading-access.test.ts`, `test/grading-domain.test.ts`, `test/grading-queries.test.ts`, and `test/grading-actions.test.ts`; expanded `test/permissions.test.ts` for `grading.view`/`grading.manage` across all roles and guest preview. Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (80 files / 610 tests), and production `pnpm build` (46 routes).

### Subject-wise marks entry (T9.3)

- `lib/marks/validation.ts`: Zod schemas for per-student marks entries (UUID student, boolean absence flag, finite 0–10000 marks or null, trimmed optional remarks capped at 300 characters) and submissions (exam schedule, class section, 1–500 unique-student entries).
- `lib/marks/scope.ts`: actor scope resolution for admins/super admins (full active school), class teachers (assigned class sections across subjects plus subject assignments), and subject teachers (assigned class/subject/section triples), with helpers for accessible schedules, allowed class IDs, and allowed section IDs.
- `lib/marks/access.ts`: `canEnterMarks` and `requireMarksEntryActor` guard returning `null` for guest preview, enforcing `result.marks.enter` for mutations, and exposing only a school-scoped actor.
- `lib/marks/queries.ts` + `lib/marks/types.ts`: school-scoped `getMarksWorkspace` returning visible exam schedules, class sections, and the active-student roster with existing marks left-joined; restricted roles only see assigned classes/subjects/sections, invalid selections are flagged, and invalid identifiers short-circuit.
- `lib/marks/actions.ts`: transactional `saveMarksAction` validates entries, resolves active-school schedule/section/students, enforces teacher assignment scope with admin/super-admin override, blocks marks changes on published exams, rejects clearing already-recorded marks unless marked absent, requires at least one entered/absent student, rejects marks above the exam maximum, skips unchanged/blank rows, inserts/updates marks with `enteredById`, appends per-student `marks.entered` / `marks.updated` audit logs with previous/current values, converts unique violations (`23505`) into duplicate-prevention errors, and revalidates marks/result paths.
- `lib/marks/display.ts` + `lib/schools/display.ts`: marks number/score/percentage formatters, entered-mark counts, student quantity labels, and audit action labels.
- `components/marks/MarksEntryForm.tsx`, `/academic/marks` page with loading/error boundaries, and sidebar navigation: subject-wise roster entry by exam schedule and section with per-student marks/absent/remarks controls, inline/toast feedback, read-only guest and published-exam states, and empty states for unassigned teachers and missing sections.
- Tests: added `test/marks-domain.test.ts`, `test/marks-access.test.ts`, `test/marks-queries.test.ts`, `test/marks-actions.test.ts`, and `test/marks-entry-form.test.tsx`; expanded `test/permissions.test.ts` for `result.draft.view`/`result.marks.enter`/`result.publish` across all roles and guest preview. Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (85 files / 654 tests), and production `pnpm build` (47 routes).

### Result calculation and publication (T9.4)

- `lib/db/schema/examinations.ts` + migration `0015`: added `exam_result_publication_status` (`draft`, `published`) and `exam_results.publication_status` (default `draft`), `published_at`, and `published_by_id` columns plus the publisher relation.
- `lib/results/calculation.ts`: pure result calculation engine computing total/obtained marks, two-decimal percentage, absent/fail/incomplete status, and grade/grade-point lookup against the school's active grading scale bands while treating missing subject marks as incomplete.
- `lib/results/scope.ts` + `lib/results/access.ts`: school-wide admin/super-admin scope and class-teacher class-section publish authority; subject teachers and other class assignments can view assigned sections without publishing; guest previews are read-only and publisher mutations require `result.publish`.
- `lib/results/queries.ts` + `lib/results/types.ts`: school-scoped results workspace listing examinations, role-scoped class sections, schedules, active student roster with stored draft/published results, active grading scale, selection fallbacks, and publishable state flags.
- `lib/results/actions.ts`: transactional `calculateResultsAction` and `publishResultsAction` with active-school validation of exam/class/section/students, assigned class-teacher-or-admin publish enforcement, published-result locking, draft recalculation/upsert, publisher metadata, grade/status summaries in append-only `results.calculated` / `results.published` audit logs, unique-violation handling, and path revalidation.
- `lib/results/display.ts`, `lib/schools/display.ts`, `/academic/results` page/loading/error routes, and sidebar navigation: DB-backed results workspace with examination/section selectors, result table showing marks/percentage/grade/status/publication timestamp, draft calculation and publication actions, lock/read-only notices, and audit labels.
- Published-result visibility and locking: portal student/parent queries now filter `exam_results.publication_status = 'published'` (marks require a published result), marks actions/queries lock marks for sections with published results, and marks/exam/grading actions revalidate the results workspace.
- Tests: added `test/results-domain.test.ts`, `test/results-access.test.ts`, `test/results-queries.test.ts`, `test/results-actions.test.ts`, and `test/results-manager.test.tsx`; expanded schema, portal-query, and marks workspace/action locking coverage. Verified with `pnpm typecheck`, `pnpm lint`, `pnpm test` (90 files / 696 tests), production `pnpm build` (48 routes), and live migration `0015`.

## Roadmap Status

- Phase 0: complete
- Phase 1: complete (migrations applied and seed verified live)
- Phase 2: complete in code; manual browser verification pending
- Phase 3: complete
- Phase 4: complete (T4.1–T4.7)
- Phase 5: complete (T5.1–T5.5)
- Phase 6: complete (T6.1–T6.5)
- Phase 6.5: complete (T6.5.1–T6.5.8 complete)
- Phase 7: complete (T7.1–T7.6)
- Phase 8: complete (T8.1–T8.7)
- Phase 9: in progress (T9.1–T9.4 complete; T9.5–T9.6 pending)
- Phases 10–13: pending

### Completed this pass

- T6.5.1 multi-school data model and school-scoped backfill: added schools/holidays schema and constants, school ownership and school-scoped uniqueness across existing tables, seed updates, migration `0008` applied live, schema tests updated/added, and typecheck/lint/tests/build passing.
- T6.5.2 role expansion and School ID + username authentication: expanded the role enum and migration `0009` (applied live), updated credentials provider and session/JWT claims, added normalized School ID/username validation and reserved platform School ID handling, env-driven Super Admin bootstrap (documented in `.env.example`), role labels/dashboards/navigation for all seven roles, class-teacher read access on existing staff pages, updated student/teacher account creation to populate usernames, and updated/expanded auth/env tests (146 tests passing, 37-route production build).
- T6.5.3 school context and tenant isolation foundation: added `users_school_membership_check` constraint and migration `0010` (applied live), `lib/schools/access.ts` and `lib/schools/scope.ts` helpers for cross-school denial/scoped queries/inserts, `lib/schools/context.ts` active-school context for pages/actions, Super Admin active-school cookie switcher in the dashboard top bar, `/access-denied` page, and expanded tests (31 files / 167 tests, 38-route production build).
- T6.5.4 Super Admin school management: added school validation/guards/management queries and transactional actions for create/edit/suspend/reactivate school, onboard Administrator/Accounts users with per-school unique usernames/emails and hashed passwords, Administrator-only password changes, cross-school overview, school detail, and global/per-school audit history pages plus Super Admin navigation; verified with 35 test files / 197 tests, typecheck, lint, production build (new `/super-admin/schools`, `/super-admin/schools/[id]`, `/super-admin/history` routes), and read-only live database queries.
- T6.5.5 school-scoped module retrofit and guest preview: scoped academic/student/teacher queries, actions, and audit logs by active school, added school+role page guards and `super_admin` management support, wired real school-scoped admin dashboard summaries and active-school navigation/guest preview messaging, and pushed guest preview resolution to the designated `GUEST_PREVIEW_SCHOOL_CODE` school; verified with 37 test files / 213 tests, typecheck, lint, and production build.
- T6.5.6 centralized permission matrix and guards: added `lib/auth/permissions.ts`, `lib/auth/guards.ts`, and school permission context/action wrappers; migrated page/action/navigation checks to permission-based `can()` guards, encoded role hierarchy, finance, attendance, results, history immutability, password authority, and guest read-only policy, disabled self-service password changes, and added matrix/guard/context tests (39 files / 232 tests, production build passing).
- T6.5.7 multi-school seed and regression coverage: extracted testable credentials authorization into `lib/auth/authorize.ts`, expanded `lib/db/seed.ts` to idempotently seed two schools with all roles and linked people records (with `SEED_DEMO_PASSWORD` handling), re-ran migrations/seed against the configured database and verified backfill invariants and seeded logins, and added auth-authorize, password-authority, school-isolation, and guest-preview regression tests; verified with 42 test files / 252 tests, typecheck, lint, and production build.
- T6.5.8 school-managed account provisioning: added `/users` school account management page/manager, permission-guarded school account queries/actions for creating/removing Accounts users and changing passwords for non-Administrator school accounts, shared validation schemas, audit logging/labels, navigation/admin links, and action/query/validation tests; verified with 44 test files / 269 tests, typecheck, lint, production build, and live database/permission checks.
- T7.1 parent profile creation and account linkage: added `lib/parents` identity/validation/access/action/query modules, `/parents` manager page with read-only staff view, generated school-scoped parent username/email with collision retry and audited creation, navigation/admin links, and identity/domain/access/action/query tests; verified with 49 test files / 292 tests, typecheck, lint, production build, and live read-only query checks.
- T7.2 database-backed parent directory: replaced `/lists/parents` mock table with a school-scoped DB-backed directory featuring linked-child summaries, search, status/link/primary-guardian filters, sorting, pagination, loading/error states, and admin/teacher access rules; added directory component tests and removed unused mock parent data; verified with 50 test files / 295 tests, typecheck, lint, and production build.
- T7.3–T7.6 parent-student links, parent/student portals, and access-control tests: added the school-scoped one-parent-per-child unique index and migration `0011`, transactional link/unlink actions with audit logs and management UI, relationship-scoped portal queries and pages for `/parent`, `/parent/children/[studentId]`, `/student`, and `/receipts/[id]`, plus tests covering sibling isolation, one-parent-per-child enforcement, published-results-only visibility, receipt/finance isolation, and cross-school denial; verified with 52 test files / 321 tests, typecheck, lint, production build, and live migration application.
- T8.1 student attendance marking: added attendance validation/access/display/query/action modules, the `/lists/attendances` class-section-date workspace and roster form, audit action labels, shared portal display re-exports, and access/action/query/component tests covering role permissions, assigned class-teacher scope, admin/super-admin overrides and corrections, duplicate prevention, audit logging, school scoping, and guest read-only preview; verified with 56 test files / 351 tests, typecheck, lint, and production build.
- T8.2 staff attendance: added the school-scoped `staff_attendance` table and migration `0012`, shared staff-role/access helpers, self check-in and admin/super-admin on-behalf/correction actions with audit logs, directory/history queries, `/staff-attendance` forms/history UI and navigation, and access/action/query tests; verified with 59 test files / 376 tests, typecheck, lint, production build, and live migration application.
- T8.3 attendance history and reports: added scoped report queries for students and staff, the `/attendance-reports` filterable history workspace with summary cards, navigation entry, and report-query scope/filter tests; verified with 60 test files / 392 tests, typecheck, lint, and production build.
- T8.4 absence alerts: added the `attendance_alerts` table and migration `0013`, working-days/holiday-aware consecutive and monthly alert engine with unique deduplication and audit logs, read/unread action and scoped queries, class-teacher/admin alert panels, and school-day/engine/query/action/panel tests; verified with 65 test files / 429 tests, typecheck, lint, production build, and live migration application.
- T8.5 parent contact follow-up: added the `attendance_parent_contacts` table and migration `0014`, scoped parent contact directory/detail queries, permission-guarded contact logging action with audit logs and scope enforcement, `/attendance-follow-up` page/form/history UI with phone `tel:` links, alert/report/dashboard/navigation links, and query/action/form/display tests; verified with 69 test files / 456 tests, typecheck, lint, production build, and live migration application.
- T8.6 attendance statistics: added role-scoped school/personal/platform attendance statistics queries and reusable statistics panels, wired summaries into admin/accounts/teacher/student/parent/super-admin dashboards, and added statistics/component tests; verified with 71 test files / 473 tests, typecheck, lint, and production build.
- T8.7 attendance permission and notification tests: hardened attendance role/scope guards (student/parent staff-report denial, unsupported section-option roles, invalid scoped user IDs), added the attendance permission matrix and cross-school denial suite, and expanded admin/super-admin override and unmarked-school-day absence-alert regressions; verified with 72 test files / 495 tests, typecheck, lint, and production build.
- T9.1 examination and exam schedule management: added `exam.manage` permissions, school-scoped exam/schedule queries with teacher assigned-class and student/parent class visibility, transactional exam/schedule CRUD actions with audit logs and duplicate/published-state protections, DB-backed `/lists/exams` tabs/forms/tables, loading/error routes, display/audit labels, and access/domain/query/action/permission tests; verified with 76 test files / 559 tests, typecheck, lint, and production build.
- T9.2 grading scale configuration: added `grading.view`/`grading.manage` permissions, school-scoped grading scale and grade band queries, transactional scale/band CRUD and activation actions with single-active-scale enforcement, duplicate/overlap validation, audit logs, DB-backed `/academic/grading` tabs/forms/tables, loading/error routes, display/audit labels, sidebar navigation, and access/domain/query/action/permission tests; verified with 80 test files / 610 tests, typecheck, lint, and production build.
- T9.3 subject-wise marks entry: added teacher/class-teacher scoped marks queries and transactional save action with marks/absence validation, published-exam locking, admin/super-admin override, audit logs, DB-backed `/academic/marks` roster form with loading/error routes, sidebar navigation, display/audit labels, and domain/access/query/action/component/permission tests; verified with 85 test files / 654 tests, typecheck, lint, and production build.
- T9.4 result calculation and publication: added result publication-state schema migration `0015`, pure calculation engine using active grading scales, role-scoped results workspace queries, transactional draft-calculation/publication actions with class-teacher section authority, admin/super-admin school override, published locks, audit logs, `/academic/results` workspace UI, portal published-only filtering, marks locks for published results, and domain/access/query/action/component/schema/portal tests; verified with 90 test files / 696 tests, typecheck, lint, production build (48 routes), and live migration application.
