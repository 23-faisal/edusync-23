import type { SchoolStatus } from "@/lib/db/schema";

export const SCHOOL_STATUS_LABELS: Record<SchoolStatus, string> = {
  active: "Active",
  suspended: "Suspended",
  archived: "Archived",
};

export function formatSchoolStatus(status: SchoolStatus | string): string {
  return SCHOOL_STATUS_LABELS[status as SchoolStatus] ?? status;
}

export function getSchoolStatusBadgeVariant(
  status: SchoolStatus | string,
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "active") {
    return "default";
  }

  if (status === "suspended") {
    return "destructive";
  }

  if (status === "archived") {
    return "secondary";
  }

  return "outline";
}

export function formatSchoolDateTime(
  value: Date | string | null | undefined,
): string {
  if (!value) {
    return "—";
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return typeof value === "string" ? value : "—";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(date);
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  "school.created": "School created",
  "school.updated": "School updated",
  "school.suspended": "School suspended",
  "school.reactivated": "School reactivated",
  "school_admin.onboarded": "School administrator onboarded",
  "school_accounts_user.onboarded": "Accounts user onboarded",
  "admin.password_changed": "Administrator password changed",
  "accounts_user.created": "Accounts user created",
  "accounts_user.removed": "Accounts user removed",
  "school_user.password_changed": "School account password changed",
  "parent.created": "Parent created",
  "parent.link.created": "Parent-student link created",
  "parent.link.removed": "Parent-student link removed",
  "attendance.marked": "Student attendance marked",
  "attendance.corrected": "Student attendance corrected",
  "staff_attendance.marked": "Staff attendance marked",
  "staff_attendance.corrected": "Staff attendance corrected",
  "attendance.absence_alert.created": "Student absence alert created",
  "attendance.parent_contact.logged": "Parent contact logged",
  "exam.created": "Examination created",
  "exam.updated": "Examination updated",
  "exam.deleted": "Examination deleted",
  "exam_schedule.created": "Exam schedule added",
  "exam_schedule.updated": "Exam schedule updated",
  "exam_schedule.deleted": "Exam schedule deleted",
  "grading_scale.created": "Grading scale created",
  "grading_scale.updated": "Grading scale updated",
  "grading_scale.activated": "Grading scale activated",
  "grading_scale.deleted": "Grading scale deleted",
  "grade_band.created": "Grade band created",
  "grade_band.updated": "Grade band updated",
  "grade_band.deleted": "Grade band deleted",
  "marks.entered": "Marks entered",
  "marks.updated": "Marks updated",
  "results.calculated": "Draft results calculated",
  "results.published": "Results published",
  "fee_category.created": "Fee category created",
  "fee_category.updated": "Fee category updated",
  "fee_category.deleted": "Fee category deleted",
  "fee_structure.created": "Fee structure created",
  "fee_structure.updated": "Fee structure updated",
  "fee_structure.deleted": "Fee structure deleted",
  "student_fee.assigned": "Student fee assigned",
  "student_fee.generated": "Student fee dues generated",
  "student_fee.updated": "Student fee updated",
  "student_fee.deleted": "Student fee deleted",
  "fee_payment.recorded": "Fee payment recorded",
  "fee_refund.recorded": "Fee refund recorded",
  "fee_void.recorded": "Fee payment voided",
};

export function formatAuditAction(action: string): string {
  return (
    AUDIT_ACTION_LABELS[action] ??
    action
      .replace(/[._]/g, " ")
      .replace(/\b\w/g, (character) => character.toUpperCase())
  );
}

export function formatAuditMetadata(
  metadata: Record<string, unknown> | null,
): string {
  if (!metadata) {
    return "—";
  }

  const entries = Object.entries(metadata);

  if (entries.length === 0) {
    return "—";
  }

  return entries
    .map(([key, value]) => {
      const displayValue =
        value && typeof value === "object"
          ? JSON.stringify(value)
          : String(value);

      return `${key}: ${displayValue}`;
    })
    .join(" · ");
}
