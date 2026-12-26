export const DEFAULT_PLATFORM_SCHOOL_ID = "PLATFORM";

export function normalizeSchoolId(value: string): string {
  return value.trim().toUpperCase();
}

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function getPlatformSchoolId(
  configured: string = DEFAULT_PLATFORM_SCHOOL_ID,
): string {
  return normalizeSchoolId(configured);
}

export function isPlatformSchoolId(
  schoolId: string,
  configured: string = DEFAULT_PLATFORM_SCHOOL_ID,
): boolean {
  return normalizeSchoolId(schoolId) === getPlatformSchoolId(configured);
}
