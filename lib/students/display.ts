import type { StudentStatus } from "./validation";

export const STUDENT_STATUS_LABELS: Record<StudentStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  graduated: "Graduated",
  transferred: "Transferred",
};

export const STUDENT_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "graduated", label: "Graduated" },
  { value: "transferred", label: "Transferred" },
] as const satisfies ReadonlyArray<{
  value: StudentStatus;
  label: string;
}>;

export function formatStudentStatus(status: string): string {
  return STUDENT_STATUS_LABELS[status as StudentStatus] ?? status;
}

export function getStudentStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "outline" | "destructive" {
  if (status === "active") {
    return "default";
  }

  if (status === "inactive") {
    return "secondary";
  }

  if (status === "transferred") {
    return "destructive";
  }

  return "outline";
}
