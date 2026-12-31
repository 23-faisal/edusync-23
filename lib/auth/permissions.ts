import { USER_ROLES } from "@/lib/auth/roles";
import type { UserRole } from "@/lib/db/schema/auth";

export const PERMISSION_DENIED_MESSAGE =
  "You do not have permission to perform this action.";

export class PermissionDeniedError extends Error {
  readonly permission: Permission;

  constructor(permission: Permission) {
    super(PERMISSION_DENIED_MESSAGE);
    this.name = "PermissionDeniedError";
    this.permission = permission;
  }
}

type PermissionDefinition = {
  description: string;
  readOnly: boolean;
  roles: readonly UserRole[];
};

const ALL_ROLES: readonly UserRole[] = [...USER_ROLES];
const STAFF_ROLES: readonly UserRole[] = [
  "admin",
  "super_admin",
  "class_teacher",
  "teacher",
];

export const PERMISSION_DEFINITIONS = {
  "dashboard.view": {
    description: "Open the dashboard assigned to the signed-in role.",
    readOnly: true,
    roles: ALL_ROLES,
  },
  "account.profile.view": {
    description: "View the signed-in account profile and settings.",
    readOnly: true,
    roles: ALL_ROLES,
  },
  "account.accounts_user.manage": {
    description: "Create or remove Accounts-role users in a school.",
    readOnly: false,
    roles: ["admin", "super_admin"],
  },
  "account.password.change_school_user": {
    description:
      "Change passwords for school staff, student, parent, and accounts users. Target-role hierarchy and school scope must still be checked.",
    readOnly: false,
    roles: ["admin", "super_admin"],
  },
  "account.password.change_admin": {
    description: "Change a school Administrator's password.",
    readOnly: false,
    roles: ["super_admin"],
  },
  "account.password.change_self": {
    description:
      "Self-service password changes are disabled; passwords are managed by authorized administrators.",
    readOnly: false,
    roles: [],
  },
  "platform.schools.view": {
    description: "View the platform school overview and school records.",
    readOnly: true,
    roles: ["super_admin"],
  },
  "platform.schools.manage": {
    description: "Create, edit, suspend, or reactivate schools.",
    readOnly: false,
    roles: ["super_admin"],
  },
  "platform.history.view": {
    description: "View append-only history across every school.",
    readOnly: true,
    roles: ["super_admin"],
  },
  "school.dashboard.view": {
    description: "View the school-scoped Administrator dashboard.",
    readOnly: true,
    roles: ["admin", "super_admin"],
  },
  "school.accounts_dashboard.view": {
    description: "View the school-scoped Accounts dashboard.",
    readOnly: true,
    roles: ["accounts", "super_admin"],
  },
  "school.teacher_dashboard.view": {
    description: "View the teacher or class-teacher dashboard.",
    readOnly: true,
    roles: ["class_teacher", "teacher"],
  },
  "school.student_dashboard.view": {
    description: "View the student's own dashboard.",
    readOnly: true,
    roles: ["student"],
  },
  "school.parent_dashboard.view": {
    description: "View the parent's linked-children dashboard.",
    readOnly: true,
    roles: ["parent"],
  },
  "school.history.view": {
    description: "View append-only history for the active school.",
    readOnly: true,
    roles: ["admin", "accounts", "super_admin"],
  },
  "history.delete": {
    description:
      "Delete history entries. Disabled for every role because history is append-only.",
    readOnly: false,
    roles: [],
  },
  "history.update": {
    description:
      "Edit history entries. Disabled for every role because history is append-only.",
    readOnly: false,
    roles: [],
  },
  "academic.view": {
    description:
      "View academic sessions, classes, sections, subjects, assignments, and routines for the active school.",
    readOnly: true,
    roles: ["admin", "super_admin", "class_teacher", "teacher"],
  },
  "academic.manage": {
    description:
      "Create, update, activate, close, or delete academic records in the active school.",
    readOnly: false,
    roles: ["admin", "super_admin"],
  },
  "student.directory.view": {
    description: "Browse the active school's student directory.",
    readOnly: true,
    roles: ["admin", "super_admin", "class_teacher", "teacher", "accounts"],
  },
  "student.view": {
    description: "View individual student profiles and academic summaries.",
    readOnly: true,
    roles: STAFF_ROLES,
  },
  "student.manage": {
    description: "Register and update student records and enrollment status.",
    readOnly: false,
    roles: ["admin", "super_admin"],
  },
  "teacher.view": {
    description: "Browse the teacher directory and view teacher profiles.",
    readOnly: true,
    roles: STAFF_ROLES,
  },
  "teacher.manage": {
    description: "Register and update teacher records and employment status.",
    readOnly: false,
    roles: ["admin", "super_admin"],
  },
  "parent.directory.view": {
    description: "Browse the active school's parent directory.",
    readOnly: true,
    roles: STAFF_ROLES,
  },
  "parent.manage": {
    description: "Create, update, link, and unlink parent records.",
    readOnly: false,
    roles: ["admin", "super_admin"],
  },
  "announcement.view": {
    description: "View announcements available to the actor's school and role.",
    readOnly: true,
    roles: ALL_ROLES,
  },
  "assignment.view": {
    description: "View assignments available to the actor's school and role.",
    readOnly: true,
    roles: ALL_ROLES,
  },
  "event.view": {
    description: "View events available to the actor's school and role.",
    readOnly: true,
    roles: ALL_ROLES,
  },
  "exam.view": {
    description: "View examinations available to the actor's school and role.",
    readOnly: true,
    roles: ALL_ROLES,
  },
  "exam.manage": {
    description:
      "Create, update, schedule, and delete examinations in the active school.",
    readOnly: false,
    roles: ["admin", "super_admin"],
  },
  "grading.view": {
    description:
      "View grading scales and grade bands configured for the active school.",
    readOnly: true,
    roles: ALL_ROLES,
  },
  "grading.manage": {
    description:
      "Create, update, activate, and delete grading scales and grade bands in the active school.",
    readOnly: false,
    roles: ["admin", "super_admin"],
  },
  "result.view": {
    description:
      "View published results for the actor's school and permitted students.",
    readOnly: true,
    roles: ALL_ROLES,
  },
  "result.draft.view": {
    description: "View draft results for assigned classes or the active school.",
    readOnly: true,
    roles: STAFF_ROLES,
  },
  "result.marks.enter": {
    description:
      "Enter or update marks for assigned subjects/classes; admins and super admins may override within the active school.",
    readOnly: false,
    roles: STAFF_ROLES,
  },
  "result.publish": {
    description:
      "Publish results for an assigned class/section; admins and super admins may override within the active school. Teachers cannot publish.",
    readOnly: false,
    roles: ["class_teacher", "admin", "super_admin"],
  },
  "attendance.view": {
    description:
      "View attendance permitted to the actor's role and own/linked/assigned scope.",
    readOnly: true,
    roles: ALL_ROLES,
  },
  "attendance.student.mark": {
    description:
      "Mark student attendance for an assigned class/section; admins and super admins may override in the active school.",
    readOnly: false,
    roles: ["class_teacher", "admin", "super_admin"],
  },
  "attendance.student.correct": {
    description: "Correct student attendance in the active school.",
    readOnly: false,
    roles: ["admin", "super_admin"],
  },
  "attendance.staff.self_mark": {
    description: "Mark the signed-in staff member's own attendance.",
    readOnly: false,
    roles: ["admin", "accounts", "class_teacher", "teacher"],
  },
  "attendance.staff.correct": {
    description: "Correct staff attendance in the active school.",
    readOnly: false,
    roles: ["admin", "super_admin"],
  },
  "attendance.report.view": {
    description: "View school-scoped student and staff attendance reports.",
    readOnly: true,
    roles: ["admin", "super_admin", "accounts", "class_teacher", "teacher"],
  },
  "attendance.absence_alert.view": {
    description: "View student absence alerts for assigned classes or the active school.",
    readOnly: true,
    roles: ["class_teacher", "admin", "super_admin"],
  },
  "attendance.parent_contact.view": {
    description: "View parent contact details and contact history for absence follow-up.",
    readOnly: true,
    roles: ["class_teacher", "admin", "super_admin"],
  },
  "attendance.parent_contact.log": {
    description: "Log manual parent contact attempts and notes.",
    readOnly: false,
    roles: ["class_teacher", "admin", "super_admin"],
  },
  "calendar.view": {
    description: "View the school calendar.",
    readOnly: true,
    roles: ALL_ROLES,
  },
  "message.view": {
    description: "View in-app messages for the actor's school and role.",
    readOnly: true,
    roles: ALL_ROLES,
  },
  "finance.setup.view": {
    description:
      "View fee categories, fee structures, and student fee dues for the active school. Admin access is read-only; students and parents use their own portal views instead.",
    readOnly: true,
    roles: ["super_admin", "admin", "accounts"],
  },
  "finance.view": {
    description:
      "View school-scoped finance data read-only for admins, full for accounts/super admin, and own/linked children only for students/parents.",
    readOnly: true,
    roles: ["super_admin", "admin", "accounts", "student", "parent"],
  },
  "finance.manage": {
    description:
      "Manage fee categories, fee structures, and due generation. Admin access is intentionally excluded.",
    readOnly: false,
    roles: ["accounts", "super_admin"],
  },
  "finance.payment.record": {
    description: "Record fee payments and immutable ledger transactions.",
    readOnly: false,
    roles: ["accounts", "super_admin"],
  },
  "finance.refund.record": {
    description: "Record audited refund or void ledger transactions.",
    readOnly: false,
    roles: ["accounts", "super_admin"],
  },
  "finance.receipt.download": {
    description:
      "Download receipts permitted to the actor's school and own/linked-children scope.",
    readOnly: true,
    roles: ["super_admin", "admin", "accounts", "student", "parent"],
  },
  "finance.reports.view": {
    description:
      "View school-scoped fee collection dashboards, outstanding dues, and student statements. Admin access is read-only; students and parents use their own portal finance views.",
    readOnly: true,
    roles: ["super_admin", "admin", "accounts"],
  },
  "finance.reports.export": {
    description:
      "Export school-scoped fee collection, outstanding dues, and student statement reports as CSV.",
    readOnly: true,
    roles: ["super_admin", "admin", "accounts"],
  },
} as const satisfies Record<string, PermissionDefinition>;

export type Permission = keyof typeof PERMISSION_DEFINITIONS;

export const PERMISSIONS = Object.keys(
  PERMISSION_DEFINITIONS,
) as Permission[];

export type PermissionActor = {
  role?: UserRole | null;
  isGuest?: boolean | null;
} | null | undefined;

export function can(actor: PermissionActor, permission: Permission): boolean {
  if (!actor?.role) {
    return false;
  }

  const definition = PERMISSION_DEFINITIONS[permission];

  if (!definition) {
    return false;
  }

  if (actor.isGuest && !definition.readOnly) {
    return false;
  }

  return (definition.roles as readonly UserRole[]).includes(actor.role);
}

export function canAny(
  actor: PermissionActor,
  permissions: readonly Permission[],
): boolean {
  return permissions.some((permission) => can(actor, permission));
}

export function canAll(
  actor: PermissionActor,
  permissions: readonly Permission[],
): boolean {
  return permissions.every((permission) => can(actor, permission));
}

export function isReadOnlyPermission(permission: Permission): boolean {
  return PERMISSION_DEFINITIONS[permission].readOnly;
}

export function rolesWithPermission(permission: Permission): readonly UserRole[] {
  return PERMISSION_DEFINITIONS[permission].roles;
}

export function permissionsForActor(actor: PermissionActor): Permission[] {
  return PERMISSIONS.filter((permission) => can(actor, permission));
}

export function getGuestPreviewPermissions(): Permission[] {
  return PERMISSIONS.filter((permission) =>
    can({ role: "admin", isGuest: true }, permission),
  );
}
