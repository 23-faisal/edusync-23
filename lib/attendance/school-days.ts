export const SCHOOL_WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

export type SchoolWeekday = (typeof SCHOOL_WEEKDAYS)[number];

export type SchoolDayConfig = {
  workingDays: readonly string[];
  holidays: readonly string[] | ReadonlySet<string>;
};

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH_PATTERN = /^(\d{4})-(\d{2})$/;

function parseIsoDate(date: string): Date | null {
  const match = ISO_DATE_PATTERN.exec(date);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return parsed;
}

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addIsoDays(date: string, delta: number): string | null {
  const parsed = parseIsoDate(date);

  if (!parsed) {
    return null;
  }

  parsed.setUTCDate(parsed.getUTCDate() + delta);
  return formatIsoDate(parsed);
}

export function getMonthKey(date: string): string | null {
  if (!parseIsoDate(date)) {
    return null;
  }

  return date.slice(0, 7);
}

export function getMonthDateRange(
  month: string,
): { startDate: string; endDate: string } | null {
  const match = ISO_MONTH_PATTERN.exec(month);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const monthNumber = Number(match[2]);

  if (monthNumber < 1 || monthNumber > 12) {
    return null;
  }

  const start = new Date(Date.UTC(year, monthNumber - 1, 1));
  const end = new Date(Date.UTC(year, monthNumber, 0));

  return {
    startDate: formatIsoDate(start),
    endDate: formatIsoDate(end),
  };
}

export function getWeekdayName(date: string): SchoolWeekday | null {
  const parsed = parseIsoDate(date);

  if (!parsed) {
    return null;
  }

  return SCHOOL_WEEKDAYS[parsed.getUTCDay()] ?? null;
}

function normalizeWorkingDays(workingDays: readonly string[]): Set<string> {
  return new Set(
    workingDays.map((day) => day.trim().toLowerCase()).filter(Boolean),
  );
}

function normalizeHolidays(
  holidays: readonly string[] | ReadonlySet<string>,
): Set<string> {
  return holidays instanceof Set ? new Set(holidays) : new Set(holidays);
}

export function isExpectedSchoolDay(
  date: string,
  config: SchoolDayConfig,
): boolean {
  const parsed = parseIsoDate(date);

  if (!parsed) {
    return false;
  }

  const weekday = SCHOOL_WEEKDAYS[parsed.getUTCDay()];

  if (!weekday) {
    return false;
  }

  const workingDays = normalizeWorkingDays(config.workingDays);
  const holidays = normalizeHolidays(config.holidays);

  return workingDays.has(weekday) && !holidays.has(date);
}

export function getPreviousExpectedSchoolDay(
  date: string,
  config: SchoolDayConfig,
): string | null {
  let cursor = addIsoDays(date, -1);

  for (let index = 0; index < 370 && cursor; index += 1) {
    if (isExpectedSchoolDay(cursor, config)) {
      return cursor;
    }

    cursor = addIsoDays(cursor, -1);
  }

  return null;
}

export function getNextExpectedSchoolDay(
  date: string,
  config: SchoolDayConfig,
): string | null {
  let cursor = addIsoDays(date, 1);

  for (let index = 0; index < 370 && cursor; index += 1) {
    if (isExpectedSchoolDay(cursor, config)) {
      return cursor;
    }

    cursor = addIsoDays(cursor, 1);
  }

  return null;
}

function toAttendanceMap(
  attendance:
    | ReadonlyMap<string, string>
    | Record<string, string>,
): ReadonlyMap<string, string> {
  if (attendance instanceof Map) {
    return attendance;
  }

  return new Map(Object.entries(attendance));
}

export function countConsecutiveAbsentSchoolDays(
  latestDate: string,
  attendance:
    | ReadonlyMap<string, string>
    | Record<string, string>,
  config: SchoolDayConfig,
): number {
  if (!isExpectedSchoolDay(latestDate, config)) {
    return 0;
  }

  const attendanceByDate = toAttendanceMap(attendance);

  if (attendanceByDate.get(latestDate) !== "absent") {
    return 0;
  }

  let count = 0;
  let cursor: string | null = latestDate;

  for (let index = 0; index < 370 && cursor; index += 1) {
    if (attendanceByDate.get(cursor) !== "absent") {
      break;
    }

    count += 1;
    cursor = getPreviousExpectedSchoolDay(cursor, config);
  }

  return count;
}

export function countMonthlyAbsentSchoolDays(
  month: string,
  attendance:
    | ReadonlyMap<string, string>
    | Record<string, string>,
  config: SchoolDayConfig,
): number {
  const monthKey = getMonthDateRange(month) ? month : null;

  if (!monthKey) {
    return 0;
  }

  const attendanceByDate = toAttendanceMap(attendance);
  let count = 0;

  for (const [date, status] of attendanceByDate.entries()) {
    if (
      status === "absent" &&
      date.startsWith(`${monthKey}-`) &&
      isExpectedSchoolDay(date, config)
    ) {
      count += 1;
    }
  }

  return count;
}
