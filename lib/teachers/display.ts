import type { TeacherStatus } from "./validation";

export const TEACHER_STATUS_LABELS: Record<TeacherStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  on_leave: "On leave",
};

export const TEACHER_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "on_leave", label: "On leave" },
] as const satisfies ReadonlyArray<{
  value: TeacherStatus;
  label: string;
}>;

export function formatTeacherStatus(status: string): string {
  return TEACHER_STATUS_LABELS[status as TeacherStatus] ?? status;
}

export function getTeacherStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "outline" | "destructive" {
  if (status === "active") {
    return "default";
  }

  if (status === "inactive") {
    return "secondary";
  }

  if (status === "on_leave") {
    return "outline";
  }

  return "secondary";
}
