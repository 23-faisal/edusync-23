import { formatAcademicDate, formatTimeLabel } from "@/lib/academic/display";
import type { ExamStatus } from "@/lib/db/schema";

export const EXAM_STATUSES = [
  "draft",
  "scheduled",
  "ongoing",
  "completed",
  "published",
] as const satisfies readonly ExamStatus[];

export const EXAM_STATUS_LABELS: Record<ExamStatus, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  ongoing: "Ongoing",
  completed: "Completed",
  published: "Published",
};

export function formatExamStatus(status: string): string {
  return EXAM_STATUS_LABELS[status as ExamStatus] ?? status;
}

export function getExamStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "published") {
    return "default";
  }

  if (status === "scheduled" || status === "ongoing") {
    return "secondary";
  }

  if (status === "completed") {
    return "outline";
  }

  return "outline";
}

export function formatExamDateRange(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
): string {
  if (!startDate && !endDate) {
    return "Dates to be announced";
  }

  if (startDate && endDate && startDate !== endDate) {
    return `${formatAcademicDate(startDate)} – ${formatAcademicDate(endDate)}`;
  }

  return formatAcademicDate(startDate ?? endDate);
}

export function formatExamTimeAndDuration(
  startTime: string | null | undefined,
  durationMinutes: number | null | undefined,
): string {
  if (!startTime && !durationMinutes) {
    return "—";
  }

  const timeLabel = startTime ? formatTimeLabel(startTime) : "Time to be announced";

  if (!durationMinutes) {
    return timeLabel;
  }

  return `${timeLabel} · ${durationMinutes} min`;
}

export function toExamTimeInputValue(
  value: string | null | undefined,
): string {
  if (!value) {
    return "";
  }

  return value.slice(0, 5);
}
