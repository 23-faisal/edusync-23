export const ADMISSION_NUMBER_PREFIX = "ADM";

export function normalizeAdmissionNumber(value: string): string {
  return value.trim().toUpperCase();
}

export function formatAdmissionNumber(year: number, sequence: number): string {
  return `${ADMISSION_NUMBER_PREFIX}-${year}-${String(sequence).padStart(4, "0")}`;
}

export function getAdmissionYear(admissionDate: string): number {
  const match = /^(\d{4})-\d{2}-\d{2}$/.exec(admissionDate);

  if (!match) {
    return new Date().getFullYear();
  }

  const year = Number(match[1]);
  return Number.isFinite(year) ? year : new Date().getFullYear();
}

export function getAdmissionNumberPrefix(year: number): string {
  return `${ADMISSION_NUMBER_PREFIX}-${year}-`;
}

export function getNextAdmissionNumber(
  existingNumbers: Iterable<string>,
  year: number,
): string {
  const prefix = getAdmissionNumberPrefix(year);
  let highestSequence = 0;

  for (const number of existingNumbers) {
    if (!number.startsWith(prefix)) {
      continue;
    }

    const suffix = number.slice(prefix.length);

    if (!/^\d+$/.test(suffix)) {
      continue;
    }

    const sequence = Number(suffix);

    if (sequence > highestSequence) {
      highestSequence = sequence;
    }
  }

  return formatAdmissionNumber(year, highestSequence + 1);
}
