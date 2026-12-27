import type { AttendanceStatusValue } from "./validation";
import { ATTENDANCE_STATUSES } from "./validation";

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
