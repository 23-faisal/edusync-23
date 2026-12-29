import "server-only";

import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lte,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import { isoDateSchema } from "@/lib/academic/validation";
import type { AttendanceSectionOption } from "@/lib/attendance/queries";
import {
  getStaffAttendanceHistory,
  type StaffAttendanceHistoryRecord,
} from "@/lib/attendance/staff-queries";
import {
  ATTENDANCE_STATUSES,
  type AttendanceStatusValue,
} from "@/lib/attendance/validation";
import { db } from "@/lib/db";
import {
  academicSessions,
  classAssignments,
  classes,
  sections,
  studentAttendance,
  students,
  teacherAssignments,
  teachers,
  users,
} from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";

const recordedByUsers = alias(users, "report_recorded_by_users");

const FULL_REPORT_ROLES: readonly UserRole[] = [
  "admin",
  "super_admin",
  "accounts",
];

export type AttendanceReportActor = {
  id: string;
  role: UserRole;
};

export type AttendanceReportSummary = {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
};

export type AttendanceReportStudentOption = {
  id: string;
  name: string;
  admissionNumber: string;
  classId: string | null;
  sectionId: string | null;
  className: string | null;
  sectionName: string | null;
};

export type StudentAttendanceReportRecord = {
  id: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  classId: string | null;
  sectionId: string | null;
  className: string | null;
  sectionName: string | null;
  date: string;
  status: AttendanceStatusValue;
  remarks: string | null;
  recordedById: string | null;
  recordedByName: string | null;
  updatedAt: string;
};

export type StudentAttendanceReportFilters = {
  fromDate?: string;
  toDate?: string;
  classId?: string;
  sectionId?: string;
  studentId?: string;
  status?: AttendanceStatusValue;
  limit?: number;
};

export type StaffAttendanceReportFilters = {
  fromDate?: string;
  toDate?: string;
  staffUserId?: string;
  status?: AttendanceStatusValue;
  limit?: number;
};

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

function isFullReportRole(role: UserRole): boolean {
  return FULL_REPORT_ROLES.includes(role);
}

function isValidStatus(value: string): value is AttendanceStatusValue {
  return (ATTENDANCE_STATUSES as readonly string[]).includes(value);
}

function clampLimit(limit: number | undefined): number {
  if (typeof limit !== "number" || !Number.isFinite(limit)) {
    return 500;
  }

  return Math.min(Math.max(Math.trunc(limit), 1), 500);
}

export function summarizeAttendanceStatuses(
  records: Array<{ status: AttendanceStatusValue }>,
): AttendanceReportSummary {
  const summary: AttendanceReportSummary = {
    total: records.length,
    present: 0,
    absent: 0,
    late: 0,
    excused: 0,
  };

  for (const record of records) {
    summary[record.status] += 1;
  }

  return summary;
}

function selectReportSections(schoolId: string) {
  return db
    .select({
      id: sections.id,
      classId: sections.classId,
      name: sections.name,
      className: classes.name,
      academicSessionName: academicSessions.name,
    })
    .from(sections)
    .innerJoin(
      classes,
      and(eq(sections.classId, classes.id), eq(classes.schoolId, schoolId)),
    )
    .innerJoin(
      academicSessions,
      and(
        eq(classes.academicSessionId, academicSessions.id),
        eq(academicSessions.schoolId, schoolId),
      ),
    );
}

export async function getAttendanceReportSections(
  schoolId: string,
  actor: AttendanceReportActor,
): Promise<AttendanceSectionOption[]> {
  if (!isUuid(schoolId)) {
    return [];
  }

  if (
    (actor.role === "class_teacher" || actor.role === "teacher") &&
    !isUuid(actor.id)
  ) {
    return [];
  }

  if (isFullReportRole(actor.role)) {
    return selectReportSections(schoolId)
      .where(eq(sections.schoolId, schoolId))
      .orderBy(
        desc(academicSessions.isActive),
        desc(academicSessions.startDate),
        asc(classes.name),
        asc(sections.name),
      );
  }

  if (actor.role === "class_teacher") {
    return selectReportSections(schoolId)
      .innerJoin(
        classAssignments,
        and(
          eq(classAssignments.classId, sections.classId),
          eq(classAssignments.sectionId, sections.id),
          eq(classAssignments.schoolId, schoolId),
        ),
      )
      .innerJoin(
        teachers,
        and(
          eq(classAssignments.teacherId, teachers.id),
          eq(teachers.schoolId, schoolId),
        ),
      )
      .where(
        and(
          eq(sections.schoolId, schoolId),
          eq(teachers.userId, actor.id),
        ),
      )
      .orderBy(
        desc(academicSessions.isActive),
        desc(academicSessions.startDate),
        asc(classes.name),
        asc(sections.name),
      );
  }

  if (actor.role === "teacher") {
    const rows = await selectReportSections(schoolId)
      .innerJoin(
        teacherAssignments,
        and(
          eq(teacherAssignments.classId, sections.classId),
          eq(teacherAssignments.sectionId, sections.id),
          eq(teacherAssignments.schoolId, schoolId),
        ),
      )
      .innerJoin(
        teachers,
        and(
          eq(teacherAssignments.teacherId, teachers.id),
          eq(teachers.schoolId, schoolId),
        ),
      )
      .where(
        and(
          eq(sections.schoolId, schoolId),
          eq(teachers.userId, actor.id),
        ),
      )
      .orderBy(
        desc(academicSessions.isActive),
        desc(academicSessions.startDate),
        asc(classes.name),
        asc(sections.name),
      );

    const deduped = new Map<string, AttendanceSectionOption>();

    for (const row of rows) {
      if (!deduped.has(row.id)) {
        deduped.set(row.id, row);
      }
    }

    return [...deduped.values()];
  }

  return [];
}

export async function getAttendanceReportStudents(
  schoolId: string,
  actor: AttendanceReportActor,
  options: { classId?: string; sectionId?: string } = {},
): Promise<AttendanceReportStudentOption[]> {
  if (!isUuid(schoolId)) {
    return [];
  }

  if (
    (options.classId !== undefined && !isUuid(options.classId)) ||
    (options.sectionId !== undefined && !isUuid(options.sectionId))
  ) {
    return [];
  }

  let allowedSectionIds: string[] | null = null;

  if (!isFullReportRole(actor.role)) {
    const scopedSections = await getAttendanceReportSections(schoolId, actor);
    allowedSectionIds = scopedSections.map((section) => section.id);

    if (allowedSectionIds.length === 0) {
      return [];
    }
  }

  const conditions: SQL[] = [eq(students.schoolId, schoolId)];

  if (options.classId) {
    conditions.push(eq(students.classId, options.classId));
  }

  if (options.sectionId) {
    conditions.push(eq(students.sectionId, options.sectionId));
  }

  if (allowedSectionIds) {
    conditions.push(inArray(students.sectionId, allowedSectionIds));
  }

  return db
    .select({
      id: students.id,
      name: users.name,
      admissionNumber: students.admissionNumber,
      classId: students.classId,
      sectionId: students.sectionId,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(students)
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
    .where(and(...conditions))
    .orderBy(asc(users.name));
}

export async function getStudentAttendanceReport(
  schoolId: string,
  actor: AttendanceReportActor,
  filters: StudentAttendanceReportFilters = {},
): Promise<{
  records: StudentAttendanceReportRecord[];
  summary: AttendanceReportSummary;
}> {
  const empty = {
    records: [] as StudentAttendanceReportRecord[],
    summary: summarizeAttendanceStatuses([]),
  };

  if (!isUuid(schoolId)) {
    return empty;
  }

  if (
    (filters.classId !== undefined && !isUuid(filters.classId)) ||
    (filters.sectionId !== undefined && !isUuid(filters.sectionId)) ||
    (filters.studentId !== undefined && !isUuid(filters.studentId)) ||
    (filters.status !== undefined && !isValidStatus(filters.status))
  ) {
    return empty;
  }

  const fromDate =
    filters.fromDate && isoDateSchema.safeParse(filters.fromDate).success
      ? filters.fromDate
      : undefined;
  const toDate =
    filters.toDate && isoDateSchema.safeParse(filters.toDate).success
      ? filters.toDate
      : undefined;

  let allowedSectionIds: string[] | null = null;

  if (!isFullReportRole(actor.role)) {
    const scopedSections = await getAttendanceReportSections(schoolId, actor);
    allowedSectionIds = scopedSections.map((section) => section.id);

    if (allowedSectionIds.length === 0) {
      return empty;
    }
  }

  const conditions: SQL[] = [eq(studentAttendance.schoolId, schoolId)];

  if (fromDate) {
    conditions.push(gte(studentAttendance.date, fromDate));
  }

  if (toDate) {
    conditions.push(lte(studentAttendance.date, toDate));
  }

  if (filters.classId) {
    conditions.push(eq(studentAttendance.classId, filters.classId));
  }

  if (filters.sectionId) {
    conditions.push(eq(studentAttendance.sectionId, filters.sectionId));
  }

  if (filters.studentId) {
    conditions.push(eq(studentAttendance.studentId, filters.studentId));
  }

  if (filters.status) {
    conditions.push(eq(studentAttendance.status, filters.status));
  }

  if (allowedSectionIds) {
    conditions.push(inArray(studentAttendance.sectionId, allowedSectionIds));
  }

  const rows = await db
    .select({
      id: studentAttendance.id,
      studentId: studentAttendance.studentId,
      studentName: users.name,
      admissionNumber: students.admissionNumber,
      classId: studentAttendance.classId,
      sectionId: studentAttendance.sectionId,
      className: classes.name,
      sectionName: sections.name,
      date: studentAttendance.date,
      status: studentAttendance.status,
      remarks: studentAttendance.remarks,
      recordedById: studentAttendance.recordedById,
      recordedByName: recordedByUsers.name,
      updatedAt: studentAttendance.updatedAt,
    })
    .from(studentAttendance)
    .innerJoin(
      students,
      and(
        eq(studentAttendance.studentId, students.id),
        eq(students.schoolId, schoolId),
      ),
    )
    .innerJoin(
      users,
      and(eq(students.userId, users.id), eq(users.schoolId, schoolId)),
    )
    .leftJoin(
      classes,
      and(
        eq(studentAttendance.classId, classes.id),
        eq(classes.schoolId, schoolId),
      ),
    )
    .leftJoin(
      sections,
      and(
        eq(studentAttendance.sectionId, sections.id),
        eq(sections.schoolId, schoolId),
      ),
    )
    .leftJoin(
      recordedByUsers,
      and(
        eq(studentAttendance.recordedById, recordedByUsers.id),
        eq(recordedByUsers.schoolId, schoolId),
      ),
    )
    .where(and(...conditions))
    .orderBy(desc(studentAttendance.date), asc(users.name))
    .limit(clampLimit(filters.limit));

  const records = rows.map((row) => ({
    ...row,
    updatedAt: row.updatedAt.toISOString(),
  }));

  return {
    records,
    summary: summarizeAttendanceStatuses(records),
  };
}

export async function getStaffAttendanceReport(
  schoolId: string,
  actor: AttendanceReportActor,
  filters: StaffAttendanceReportFilters = {},
): Promise<{
  records: StaffAttendanceHistoryRecord[];
  summary: AttendanceReportSummary;
}> {
  const empty = {
    records: [] as StaffAttendanceHistoryRecord[],
    summary: summarizeAttendanceStatuses([]),
  };

  if (!isUuid(schoolId)) {
    return empty;
  }

  if (
    filters.status !== undefined &&
    !isValidStatus(filters.status)
  ) {
    return empty;
  }

  if (
    !isFullReportRole(actor.role) &&
    actor.role !== "class_teacher" &&
    actor.role !== "teacher"
  ) {
    return empty;
  }

  const fullAccess = isFullReportRole(actor.role);
  const requestedStaffId = fullAccess ? filters.staffUserId : actor.id;

  if (requestedStaffId !== undefined && !isUuid(requestedStaffId)) {
    return empty;
  }

  if (!fullAccess && !isUuid(actor.id)) {
    return empty;
  }

  const records = await getStaffAttendanceHistory(schoolId, {
    staffUserId: requestedStaffId,
    fromDate:
      filters.fromDate && isoDateSchema.safeParse(filters.fromDate).success
        ? filters.fromDate
        : undefined,
    toDate:
      filters.toDate && isoDateSchema.safeParse(filters.toDate).success
        ? filters.toDate
        : undefined,
    status: filters.status,
    limit: clampLimit(filters.limit),
  });

  return {
    records,
    summary: summarizeAttendanceStatuses(records),
  };
}
