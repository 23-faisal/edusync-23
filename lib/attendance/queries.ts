import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { isoDateSchema } from "@/lib/academic/validation";
import type { AttendanceStatusValue } from "@/lib/attendance/validation";
import { db } from "@/lib/db";
import {
  academicSessions,
  classAssignments,
  classes,
  sections,
  studentAttendance,
  students,
  teachers,
  users,
} from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";

export type AttendanceSectionOption = {
  id: string;
  classId: string;
  name: string;
  className: string;
  academicSessionName: string;
};

function selectAttendanceSectionOptions(schoolId: string) {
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

export async function getAttendanceSectionOptions(
  schoolId: string,
  user: { id: string; role: UserRole },
): Promise<AttendanceSectionOption[]> {
  if (!z.uuid().safeParse(schoolId).success) {
    return [];
  }

  const hasFullAccess = user.role === "admin" || user.role === "super_admin";

  if (
    !hasFullAccess &&
    (user.role !== "class_teacher" || !z.uuid().safeParse(user.id).success)
  ) {
    return [];
  }

  if (hasFullAccess) {
    return selectAttendanceSectionOptions(schoolId)
      .where(eq(sections.schoolId, schoolId))
      .orderBy(
        desc(academicSessions.isActive),
        desc(academicSessions.startDate),
        asc(classes.name),
        asc(sections.name),
      );
  }

  return selectAttendanceSectionOptions(schoolId)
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
        eq(teachers.userId, user.id),
      ),
    )
    .orderBy(
      desc(academicSessions.isActive),
      desc(academicSessions.startDate),
      asc(classes.name),
      asc(sections.name),
    );
}

export type AttendanceRosterAttendance = {
  id: string;
  status: AttendanceStatusValue;
  remarks: string | null;
  recordedById: string | null;
  updatedAt: string;
};

export type AttendanceRosterStudent = {
  id: string;
  userId: string;
  name: string;
  admissionNumber: string;
  status: string;
  attendance: AttendanceRosterAttendance | null;
};

export async function getAttendanceRoster(
  schoolId: string,
  classId: string,
  sectionId: string,
  date: string,
): Promise<AttendanceRosterStudent[]> {
  if (
    !z.uuid().safeParse(schoolId).success ||
    !z.uuid().safeParse(classId).success ||
    !z.uuid().safeParse(sectionId).success ||
    !isoDateSchema.safeParse(date).success
  ) {
    return [];
  }

  const rows = await db
    .select({
      id: students.id,
      userId: students.userId,
      name: users.name,
      admissionNumber: students.admissionNumber,
      status: students.status,
      attendanceId: studentAttendance.id,
      attendanceStatus: studentAttendance.status,
      attendanceRemarks: studentAttendance.remarks,
      attendanceRecordedById: studentAttendance.recordedById,
      attendanceUpdatedAt: studentAttendance.updatedAt,
    })
    .from(students)
    .innerJoin(
      users,
      and(eq(students.userId, users.id), eq(users.schoolId, schoolId)),
    )
    .leftJoin(
      studentAttendance,
      and(
        eq(studentAttendance.studentId, students.id),
        eq(studentAttendance.schoolId, schoolId),
        eq(studentAttendance.date, date),
      ),
    )
    .where(
      and(
        eq(students.schoolId, schoolId),
        eq(students.classId, classId),
        eq(students.sectionId, sectionId),
        eq(students.status, "active"),
      ),
    )
    .orderBy(asc(users.name));

  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    name: row.name,
    admissionNumber: row.admissionNumber,
    status: row.status,
    attendance:
      row.attendanceId && row.attendanceStatus && row.attendanceUpdatedAt
        ? {
            id: row.attendanceId,
            status: row.attendanceStatus,
            remarks: row.attendanceRemarks,
            recordedById: row.attendanceRecordedById,
            updatedAt: row.attendanceUpdatedAt.toISOString(),
          }
        : null,
  }));
}
