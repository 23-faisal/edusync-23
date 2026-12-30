const marksNumberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

export function formatMarksNumber(value: number): string {
  return marksNumberFormatter.format(value);
}

export function formatMarksObtained(
  marksObtained: number,
  isAbsent: boolean,
): string {
  if (isAbsent) {
    return "Absent";
  }

  return formatMarksNumber(marksObtained);
}

export function formatMarksScore(
  marksObtained: number,
  isAbsent: boolean,
  maxMarks: number,
): string {
  if (isAbsent) {
    return "Absent";
  }

  return `${formatMarksNumber(marksObtained)} / ${formatMarksNumber(maxMarks)}`;
}

export function formatMarksPercentage(
  marksObtained: number,
  isAbsent: boolean,
  maxMarks: number,
): string {
  if (maxMarks <= 0) {
    return "—";
  }

  const value = isAbsent ? 0 : (marksObtained / maxMarks) * 100;

  return `${marksNumberFormatter.format(value)}%`;
}

export function countEnteredMarks(
  students: Array<{ mark: unknown | null }>,
): number {
  return students.reduce(
    (count, student) => count + (student.mark ? 1 : 0),
    0,
  );
}

export function studentCountLabel(count: number): string {
  return `${count} ${count === 1 ? "student" : "students"}`;
}
