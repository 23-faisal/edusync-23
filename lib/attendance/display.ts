import type { AttendanceAlertRule } from "@/lib/db/schema";
import type { AttendanceStatusValue, ParentContactMethod } from "./validation";
import { ATTENDANCE_STATUSES, PARENT_CONTACT_METHODS } from "./validation";

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatusValue, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  excused: "Excused",
};

export const ATTENDANCE_STATUS_OPTIONS = ATTENDANCE_STATUSES.map((value) => ({
  value,
  label: ATTENDANCE_STATUS_LABELS[value],
}));

export function formatAttendanceStatus(status: string): string {
  return (
    ATTENDANCE_STATUS_LABELS[status as AttendanceStatusValue] ?? status
  );
}

export function getAttendanceStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "present") {
    return "default";
  }

  if (status === "absent") {
    return "destructive";
  }

  if (status === "late") {
    return "outline";
  }

  return "secondary";
}

export const ATTENDANCE_PARENT_CONTACT_METHOD_LABELS: Record<
  ParentContactMethod,
  string
> = {
  call: "Phone call",
  sms: "SMS",
  meeting: "In-person meeting",
  other: "Other",
};

export const ATTENDANCE_PARENT_CONTACT_METHOD_OPTIONS =
  PARENT_CONTACT_METHODS.map((value) => ({
    value,
    label: ATTENDANCE_PARENT_CONTACT_METHOD_LABELS[value],
  }));

export function formatAttendanceParentContactMethod(method: string): string {
  return (
    ATTENDANCE_PARENT_CONTACT_METHOD_LABELS[
      method as ParentContactMethod
    ] ?? method
  );
}

export function getTelHref(phone: string | null | undefined): string | null {
  if (!phone) {
    return null;
  }

  const trimmed = phone.trim();

  if (!trimmed) {
    return null;
  }

  const normalized = trimmed.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");

  if (!/\d/.test(normalized)) {
    return null;
  }

  return `tel:${normalized}`;
}

export const ATTENDANCE_ALERT_RULE_LABELS: Record<
  AttendanceAlertRule,
  string
> = {
  consecutive: "2 consecutive school days absent",
  monthly: "3 absent school days in the month",
};

export function formatAttendanceAlertRule(rule: string): string {
  return (
    ATTENDANCE_ALERT_RULE_LABELS[rule as AttendanceAlertRule] ?? rule
  );
}

export function formatAttendanceMonth(month: string): string {
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return month;
  }

  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1, 1));

  if (Number.isNaN(date.getTime())) {
    return month;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
