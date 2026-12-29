import "server-only";

import { and, asc, count, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { getAttendanceReportSections } from "@/lib/attendance/report-queries";
import { db } from "@/lib/db";
import {
  classes,
  parents,
  schools,
  sections,
  staffAttendance,
  studentAttendance,
  studentParents,
  students,
  users,
} from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";

export type AttendanceStatusCounts = {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  attendanceRate: number;
};

export type SchoolAttendanceStatistics = {
  student: AttendanceStatusCounts;
  staff: AttendanceStatusCounts;
};

export type ParentChildAttendanceStatistics = {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
  summary: AttendanceStatusCounts;
};

export type ParentAttendanceStatistics = {
  totals: AttendanceStatusCounts;
  children: ParentChildAttendanceStatistics[];
};

export type PlatformSchoolAttendanceStatistics = {
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolStatus: string;
  student: AttendanceStatusCounts;
  staff: AttendanceStatusCounts;
};

export type PlatformAttendanceStatistics = {
  totals: {
    schools: number;
    student: AttendanceStatusCounts;
    staff: AttendanceStatusCounts;
  };
  schools: PlatformSchoolAttendanceStatistics[];
};

type CountRow = {
  status: string;
  value: number | string | null;
};

const FULL_SCHOOL_STAT_ROLES: readonly UserRole[] = [
  "super_admin",
  "admin",
  "accounts",
];

const STAFF_STAT_ROLES: readonly UserRole[] = [
  "super_admin",
  "admin",
  "accounts",
  "class_teacher",
  "teacher",
];

export function createEmptyAttendanceCounts(): AttendanceStatusCounts {
  return {
    total: 0,
    present: 0,
    absent: 0,
    late: 0,
    excused: 0,
    attendanceRate: 0,
  };
}

export function summarizeAttendanceCountRows(
  rows: readonly CountRow[],
): AttendanceStatusCounts {
  const summary = createEmptyAttendanceCounts();

  for (const row of rows) {
    if (
      row.status !== "present" &&
      row.status !== "absent" &&
      row.status !== "late" &&
      row.status !== "excused"
    ) {
      continue;
    }

    summary[row.status] += Number(row.value ?? 0);
  }

  summary.total =
    summary.present + summary.absent + summary.late + summary.excused;
  summary.attendanceRate =
    summary.total > 0
      ? Math.round((summary.present / summary.total) * 1000) / 10
      : 0;

  return summary;
}

export function mergeAttendanceCounts(
  summaries: readonly AttendanceStatusCounts[],
): AttendanceStatusCounts {
  const merged = createEmptyAttendanceCounts();

  for (const summary of summaries) {
    merged.present += summary.present;
    merged.absent += summary.absent;
    merged.late += summary.late;
    merged.excused += summary.excused;
  }

  merged.total =
    merged.present + merged.absent + merged.late + merged.excused;
  merged.attendanceRate =
    merged.total > 0
      ? Math.round((merged.present / merged.total) * 1000) / 10
      : 0;

  return merged;
}

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

function isFullSchoolStatRole(role: UserRole): boolean {
  return FULL_SCHOOL_STAT_ROLES.includes(role);
}

function isStaffStatRole(role: UserRole): boolean {
  return STAFF_STAT_ROLES.includes(role);
}

function selectAllStudentAttendanceCounts(schoolId: string) {
  return db
    .select({
      status: studentAttendance.status,
      value: count(),
    })
    .from(studentAttendance)
    .where(eq(studentAttendance.schoolId, schoolId))
    .groupBy(studentAttendance.status);
}

function selectSectionStudentAttendanceCounts(
  schoolId: string,
  sectionIds: string[],
) {
  return db
    .select({
      status: studentAttendance.status,
      value: count(),
    })
    .from(studentAttendance)
    .where(
      and(
        eq(studentAttendance.schoolId, schoolId),
        inArray(studentAttendance.sectionId, sectionIds),
      ),
    )
    .groupBy(studentAttendance.status);
}

function selectAllStaffAttendanceCounts(schoolId: string) {
  return db
    .select({
      status: staffAttendance.status,
      value: count(),
    })
    .from(staffAttendance)
    .where(eq(staffAttendance.schoolId, schoolId))
    .groupBy(staffAttendance.status);
}

function selectUserStaffAttendanceCounts(schoolId: string, userId: string) {
  return db
    .select({
      status: staffAttendance.status,
      value: count(),
    })
    .from(staffAttendance)
    .where(
      and(
        eq(staffAttendance.schoolId, schoolId),
        eq(staffAttendance.userId, userId),
      ),
    )
    .groupBy(staffAttendance.status);
}

export async function getSchoolAttendanceStatistics(
  schoolId: string,
  actor: { id: string; role: UserRole },
): Promise<SchoolAttendanceStatistics> {
  const empty: SchoolAttendanceStatistics = {
    student: createEmptyAttendanceCounts(),
    staff: createEmptyAttendanceCounts(),
  };

  if (
    !isUuid(schoolId) ||
    !isStaffStatRole(actor.role) ||
    (!isFullSchoolStatRole(actor.role) && !isUuid(actor.id))
  ) {
    return empty;
  }

  const fullSchoolAccess = isFullSchoolStatRole(actor.role);
  let allowedSectionIds: string[] | null = null;

  if (!fullSchoolAccess) {
    const scopedSections = await getAttendanceReportSections(schoolId, actor);
    allowedSectionIds = scopedSections.map((section) => section.id);
  }

  const emptyStudentRows: CountRow[] = [];

  const studentQuery = fullSchoolAccess
    ? selectAllStudentAttendanceCounts(schoolId)
    : allowedSectionIds && allowedSectionIds.length > 0
      ? selectSectionStudentAttendanceCounts(schoolId, allowedSectionIds)
      : Promise.resolve(emptyStudentRows);

  const staffQuery = fullSchoolAccess
    ? selectAllStaffAttendanceCounts(schoolId)
    : selectUserStaffAttendanceCounts(schoolId, actor.id);

  const [studentRows, staffRows] = await Promise.all([
    studentQuery,
    staffQuery,
  ]);

  return {
    student: summarizeAttendanceCountRows(studentRows as CountRow[]),
    staff: summarizeAttendanceCountRows(staffRows as CountRow[]),
  };
}

export async function getStudentOwnAttendanceStatistics(
  schoolId: string,
  studentUserId: string,
): Promise<AttendanceStatusCounts> {
  if (!isUuid(schoolId) || !isUuid(studentUserId)) {
    return createEmptyAttendanceCounts();
  }

  const rows = await db
    .select({
      status: studentAttendance.status,
      value: count(),
    })
    .from(studentAttendance)
    .innerJoin(
      students,
      and(
        eq(studentAttendance.studentId, students.id),
        eq(students.schoolId, schoolId),
      ),
    )
    .where(
      and(
        eq(studentAttendance.schoolId, schoolId),
        eq(students.userId, studentUserId),
      ),
    )
    .groupBy(studentAttendance.status);

  return summarizeAttendanceCountRows(rows as CountRow[]);
}

export async function getParentChildrenAttendanceStatistics(
  schoolId: string,
  parentUserId: string,
): Promise<ParentAttendanceStatistics> {
  const empty: ParentAttendanceStatistics = {
    totals: createEmptyAttendanceCounts(),
    children: [],
  };

  if (!isUuid(schoolId) || !isUuid(parentUserId)) {
    return empty;
  }

  const childRows = await db
    .select({
      studentId: students.id,
      studentName: users.name,
      admissionNumber: students.admissionNumber,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(parents)
    .innerJoin(
      studentParents,
      and(
        eq(studentParents.parentId, parents.id),
        eq(studentParents.schoolId, schoolId),
      ),
    )
    .innerJoin(
      students,
      and(
        eq(studentParents.studentId, students.id),
        eq(students.schoolId, schoolId),
      ),
    )
    .innerJoin(
      users,
      and(eq(students.userId, users.id), eq(users.schoolId, schoolId)),
    )
    .leftJoin(
      classes,
      and(eq(students.classId, classes.id), eq(classes.schoolId, schoolId)),
    )
    .leftJoin(
      sections,
      and(
        eq(students.sectionId, sections.id),
        eq(sections.schoolId, schoolId),
      ),
    )
    .where(
      and(
        eq(parents.schoolId, schoolId),
        eq(parents.userId, parentUserId),
      ),
    )
    .orderBy(asc(users.name));

  if (childRows.length === 0) {
    return empty;
  }

  const studentIds = childRows.map((child) => child.studentId);
  const attendanceRows = await db
    .select({
      studentId: studentAttendance.studentId,
      status: studentAttendance.status,
      value: count(),
    })
    .from(studentAttendance)
    .where(
      and(
        eq(studentAttendance.schoolId, schoolId),
        inArray(studentAttendance.studentId, studentIds),
      ),
    )
    .groupBy(studentAttendance.studentId, studentAttendance.status);

  const rowsByStudent = new Map<string, CountRow[]>();

  for (const row of attendanceRows) {
    const existing = rowsByStudent.get(row.studentId) ?? [];
    existing.push({ status: row.status, value: row.value });
    rowsByStudent.set(row.studentId, existing);
  }

  const children = childRows.map((child) => ({
    ...child,
    summary: summarizeAttendanceCountRows(
      rowsByStudent.get(child.studentId) ?? [],
    ),
  }));

  return {
    totals: mergeAttendanceCounts(children.map((child) => child.summary)),
    children,
  };
}

export async function getPlatformAttendanceStatistics(): Promise<PlatformAttendanceStatistics> {
  const schoolRows = await db
    .select({
      id: schools.id,
      name: schools.name,
      code: schools.code,
      status: schools.status,
    })
    .from(schools)
    .orderBy(asc(schools.name));

  if (schoolRows.length === 0) {
    return {
      totals: {
        schools: 0,
        student: createEmptyAttendanceCounts(),
        staff: createEmptyAttendanceCounts(),
      },
      schools: [],
    };
  }

  const [studentRows, staffRows] = await Promise.all([
    db
      .select({
        schoolId: studentAttendance.schoolId,
        status: studentAttendance.status,
        value: count(),
      })
      .from(studentAttendance)
      .groupBy(studentAttendance.schoolId, studentAttendance.status),
    db
      .select({
        schoolId: staffAttendance.schoolId,
        status: staffAttendance.status,
        value: count(),
      })
      .from(staffAttendance)
      .groupBy(staffAttendance.schoolId, staffAttendance.status),
  ]);

  const studentRowsBySchool = new Map<string, CountRow[]>();
  const staffRowsBySchool = new Map<string, CountRow[]>();

  for (const row of studentRows) {
    const existing = studentRowsBySchool.get(row.schoolId) ?? [];
    existing.push({ status: row.status, value: row.value });
    studentRowsBySchool.set(row.schoolId, existing);
  }

  for (const row of staffRows) {
    const existing = staffRowsBySchool.get(row.schoolId) ?? [];
    existing.push({ status: row.status, value: row.value });
    staffRowsBySchool.set(row.schoolId, existing);
  }

  const schoolStatistics = schoolRows.map((school) => ({
    schoolId: school.id,
    schoolName: school.name,
    schoolCode: school.code,
    schoolStatus: school.status,
    student: summarizeAttendanceCountRows(
      studentRowsBySchool.get(school.id) ?? [],
    ),
    staff: summarizeAttendanceCountRows(
      staffRowsBySchool.get(school.id) ?? [],
    ),
  }));

  return {
    totals: {
      schools: schoolStatistics.length,
      student: mergeAttendanceCounts(
        schoolStatistics.map((school) => school.student),
      ),
      staff: mergeAttendanceCounts(
        schoolStatistics.map((school) => school.staff),
      ),
    },
    schools: schoolStatistics,
  };
}
