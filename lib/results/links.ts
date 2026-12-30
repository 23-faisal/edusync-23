export function getReportCardHref(
  studentId: string,
  examId?: string | null,
): string {
  const params = new URLSearchParams();

  if (examId) {
    params.set("examId", examId);
  }

  params.set("studentId", studentId);

  return `/lists/result?${params.toString()}`;
}
