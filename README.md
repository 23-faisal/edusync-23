# EduSync 23

**One Platform. Every School Operation.**

EduSync 23 is a modern, full-stack, **multi-school** management platform that centralizes educational administration across multiple schools in one deployment. It isolates each school's data while giving school staff, students, and parents role-specific access to academics, attendance, examinations, fees, schedules, and communication.

## Product Requirements

### Multi-school

- One deployment can serve multiple schools with strict school-level data isolation.
- Every school-owned record (academics, people, attendance, exams, results, fees, transactions, receipts, notices, and audit logs) is scoped to a school.
- `super_admin` (developer/owner) can access and manage everything across every school.
- Except for `super_admin`, each user belongs to exactly one school and can only access data within that school and role permissions.
- Uniqueness rules (admission numbers, employee IDs, class/section names, fee codes, receipt numbers, etc.) are enforced within the appropriate school scope. School IDs (school codes) are globally unique, and usernames are unique within each school.
- School users sign in with **School ID + username + password**; the School ID identifies the school/tenant.
- The initial Super Admin is provisioned through environment configuration, never hardcoded in the repository; the existing seeded admin becomes Admin of the initial school.

### Roles

| Role | Scope | Responsibilities |
| --- | --- | --- |
| **Super Admin** | All schools | Developer/owner role. Full access to every school and module, school lifecycle management, global reporting, override access across the platform, and changes Admin passwords. |
| **Admin** | Single school | Headteacher/school owner. Full visibility of their school across all modules; manages school users and academics; can create/remove Accounts-role users; changes passwords for all school accounts (staff, students, parents); can publish results; finance is read-only. All Admin decisions are recorded in immutable history. |
| **Accounts** | Single school, Accounts section | Manages fee structures, fee categories, payments, refunds/adjustments, receipts, dues, and financial reports. Only Accounts can modify financial inputs/outputs (with Super Admin override). Can view basic student/class information needed for billing but cannot modify academic data. All Accounts decisions are recorded in immutable history. |
| **Class Teacher** | Single school, assigned class/section | Takes student attendance for their assigned class/section, receives two-consecutive-day or three-days-per-month absence alerts, can contact parents, and can publish results for their assigned class/section. |
| **Teacher** | Single school | Can access all student and parent records within their school and manage assigned subject marks entry. Cannot publish results unless also the assigned class teacher. |
| **Student** | Own account only | Views own profile, attendance, published results, fees, payments, dues, and receipts. |
| **Parent** | Own account and linked children | Views own profile and linked children's attendance, published results, fees, payments, dues, and receipts. |

### Family and access rules

- A parent may have multiple children.
- Each child/student can belong to only one parent/guardian account.
- Students can access only their own information.
- Parents can access only their own information and their linked children's information.
- Teachers can view student and parent records within their school.
- All access is additionally restricted by school scope and role.

### Accounts, sign-in, usernames, and passwords

- There is no public self-registration. School Admin/Super Admin create and manage accounts within their school/global scope.
- School users sign in with **School ID + username + password**. The School ID determines the school context; usernames are unique within each school.
- **Super Admin** signs in with the same three fields using a **reserved platform School ID** (default `PLATFORM`, configurable via environment configuration and never usable by a real school) plus their Super Admin username and password.
- Account passwords are set by Admin/Super Admin. There is no forced first-login password change; users continue using the assigned password.
- **Password change authority:** Admin changes passwords for all school accounts within their school — school staff (`accounts`, `class_teacher`, `teacher`), plus `student` and `parent` accounts. Super Admin changes Admin passwords. There is no student/parent/staff self-service password change.
- There is no self-service password change or email-based reset.
- **Student and parent usernames (format to finalize later):** proposed generated logins are `student_name + date_of_birth + random_number + @school_name` for students and `parent_name + student_name + random_number + @school_name` for parents. Exact normalization, domain format, collision handling, and uniqueness rules will be discussed later.
- Admin can create and remove Accounts-role users for their school; every Admin and Accounts decision is recorded in append-only history that Admin cannot delete or modify.

### Guest preview

- **Continue as guest** remains available in production as a read-only preview; guests can never perform mutations.
- In multi-school mode, guest preview should be scoped to a designated demo/preview school so private data from real schools is not exposed.

### Attendance and absence alerts

- Attendance is tracked for everyone in the school: students and all school staff (admin, accounts, class teachers, teachers).
- The assigned **Class Teacher** takes student attendance for their class/section; Admin and Super Admin have override access.
- All school staff have school-scoped attendance records and can self-mark/check in; Admin and Super Admin can correct or mark on their behalf.
- Schools configure working days (default Mon–Fri) and holidays; absence counts only expected/marked school days.
- The assigned class teacher receives a notification when a student is:
  - absent for **2 consecutive school days**, or
  - absent for **3 school days total in the same calendar month** (the class teacher is notified once when the monthly threshold is reached)
- The parent's phone number is stored in the app and visible to authorized staff. From the absence alert/attendance view, the class teacher can call the parent manually and log the contact attempt/note. Automated SMS/email is not required.
- Students and parents can view attendance for themselves/linked children only.

### Finance and receipts

- Fee categories include **admission fee**, **monthly fee**, **cultural fee**, and **other fee**.
- Only **Accounts** can create or modify money-related records (with **Super Admin** global override); **Admin** can view financial data but cannot mutate it.
- Admin can still create and remove Accounts-role users; those account-management decisions are recorded in immutable history.
- Every decision made by Admin and Accounts is recorded in an append-only **History** section; Admin cannot delete or modify history entries. Super Admin can review history across schools.
- Every payment/transaction is stored in an immutable ledger. Corrections use new refund/reversal/adjustment transactions with audit trails rather than editing or deleting history.
- Every financial transaction stores a generated receipt with a unique receipt number and immutable snapshot data.
- Receipts can be downloaded at any time by authorized users:
  - Student: own receipts
  - Parent: linked children's receipts
  - Admin/Accounts: receipts within their school
  - Super Admin: receipts across all schools
- Students and parents can view fee details, dues, payment history, and receipts for themselves/linked children only.

### Results

- Results have draft and published states.
- Only the assigned **Class Teacher** (for their class/section) and **Admin** (within their school) can publish results, with **Super Admin** override.
- Teachers can enter marks but cannot publish results unless they are the assigned class teacher.
- Students and parents see only published results for themselves/linked children.

## Features

- Multi-School Management with school switcher and school-scoped data isolation
- Role-Based Access Control for Super Admin, Admin, Accounts, Class Teacher, Teacher, Student, and Parent
- School-managed accounts with per-school usernames, Admin/Super Admin-set passwords, and role-based password change authority
- School ID + username + password sign-in
- Read-only **Continue as guest** preview available in production (restricted to demo/preview data)
- Append-only History for all Admin and Accounts decisions, which Admin cannot delete
- Academic Management (sessions, classes, sections, subjects, assignments, routines)
- Student Management with admission numbers, profiles, class/section assignment, and status
- Teacher Management with employee IDs, qualifications, status, class roles, and subject assignments
- Parent Management and Parent/Student Portals with strict child scoping
- Attendance Tracking for students and all school staff with class-teacher marking, school scoping, two-consecutive-day or three-days-per-month absence alerts, and manual parent-contact logging
- Exam & Result Management with marks entry, result calculation, and draft/publish workflow
- Accounts & Fee Management with admission, monthly, cultural, and other fees
- Immutable financial transactions and downloadable receipts
- Notice & Announcement System with school/role targeting
- Dashboards & Analytics per role, including global Super Admin overview
- Audit Logs for sensitive actions, status changes, results publication, and financial transactions
- Responsive Design

## Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript
- **UI:** Tailwind CSS, shadcn/ui, Lucide React
- **Data & Forms:** TanStack Query, React Hook Form, Zod
- **Backend:** Next.js server-side functionality
- **Database:** PostgreSQL, Drizzle ORM
- **Authentication:** Auth.js (NextAuth)

## Vision

EduSync 23 aims to simplify school operations by bringing all academic, financial, and administrative activities for multiple schools into one unified platform, improving efficiency, transparency, and communication among super administrators, school administrators, accounts teams, teachers, students, and parents.

## Tagline Ideas

- One Platform. Every School Operation.
- Synchronizing Education in One Place.
- Smart School Management, Unified.
- Everything Your School Needs, In One System.
- Connecting Students, Teachers, and Success.
