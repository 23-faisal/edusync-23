import type { ExamResultPublicationStatus } from "@/lib/db/schema";

export const RESULT_PUBLICATION_STATUS_LABELS: Record<
  ExamResultPublicationStatus,
  string
> = {
  draft: "Draft",
  published: "Published",
};

export function formatResultPublicationStatus(status: string): string {
  return (
    RESULT_PUBLICATION_STATUS_LABELS[
      status as ExamResultPublicationStatus
    ] ?? status
  );
}

export function getResultPublicationBadgeVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  return status === "published" ? "default" : "outline";
}

export function formatResultPercentage(percentage: number): string {
  const formatter = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  });

  return `${formatter.format(percentage)}%`;
}

export function formatResultGrade(
  grade: string | null | undefined,
  gradePoint: number | null | undefined,
): string {
  if (!grade) {
    return "—";
  }

  if (gradePoint === null || gradePoint === undefined) {
    return grade;
  }

  const formatter = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  });

  return `${grade} (${formatter.format(gradePoint)})`;
}
