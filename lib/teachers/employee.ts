export const EMPLOYEE_ID_PREFIX = "TCH";

export function normalizeEmployeeId(value: string): string {
  return value.trim().toUpperCase();
}

export function formatEmployeeId(year: number, sequence: number): string {
  return `${EMPLOYEE_ID_PREFIX}-${year}-${String(sequence).padStart(4, "0")}`;
}

export function getEmployeeYear(joiningDate: string | null): number {
  const match = joiningDate
    ? /^(\d{4})-\d{2}-\d{2}$/.exec(joiningDate)
    : null;

  if (!match) {
    return new Date().getFullYear();
  }

  const year = Number(match[1]);
  return Number.isFinite(year) ? year : new Date().getFullYear();
}

export function getEmployeeIdPrefix(year: number): string {
  return `${EMPLOYEE_ID_PREFIX}-${year}-`;
}

export function getNextEmployeeId(
  existingIds: Iterable<string>,
  year: number,
): string {
  const prefix = getEmployeeIdPrefix(year);
  let highestSequence = 0;

  for (const id of existingIds) {
    if (!id.startsWith(prefix)) {
      continue;
    }

    const suffix = id.slice(prefix.length);

    if (!/^\d+$/.test(suffix)) {
      continue;
    }

    const sequence = Number(suffix);

    if (sequence > highestSequence) {
      highestSequence = sequence;
    }
  }

  return formatEmployeeId(year, highestSequence + 1);
}
