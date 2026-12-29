const percentageFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

const gradePointFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

export function formatPercentage(value: number): string {
  return `${percentageFormatter.format(value)}%`;
}

export function formatPercentageRange(
  minPercentage: number,
  maxPercentage: number,
): string {
  return `${formatPercentage(minPercentage)} – ${formatPercentage(maxPercentage)}`;
}

export function formatGradePoint(gradePoint: number | null | undefined): string {
  if (gradePoint === null || gradePoint === undefined) {
    return "—";
  }

  return gradePointFormatter.format(gradePoint);
}
