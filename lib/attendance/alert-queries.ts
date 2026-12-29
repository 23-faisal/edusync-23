import "server-only";

import { and, desc, eq, isNull, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  attendanceAlerts,
  classes,
  sections,
  students,
  users,
  type AttendanceAlertRule,
} from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";

const studentUsers = alias(users, "alert_student_users");
const recipientUsers = alias(users, "alert_recipient_users");

export type AttendanceAlertRecord = {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  classId: string | null;
  sectionId: string | null;
  className: string | null;
  sectionName: string | null;
  recipientUserId: string;
  recipientName: string;
  rule: AttendanceAlertRule;
  month: string;
  threshold: number;
  absenceCount: number;
  triggerDate: string;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AttendanceAlertQueryOptions = {
  unreadOnly?: boolean;
  limit?: number;
};

const ALERT_VIEW_ROLES: readonly UserRole[] = [
  "class_teacher",
  "admin",
  "super_admin",
];

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

export async function getAttendanceAlertsForUser(
  schoolId: string,
  user: { id: string; role: UserRole },
  options: AttendanceAlertQueryOptions = {},
): Promise<AttendanceAlertRecord[]> {
  if (!isUuid(schoolId) || !ALERT_VIEW_ROLES.includes(user.role)) {
    return [];
  }

  if (user.role === "class_teacher" && !isUuid(user.id)) {
    return [];
  }

  const conditions: SQL[] = [eq(attendanceAlerts.schoolId, schoolId)];

  if (user.role === "class_teacher") {
    conditions.push(eq(attendanceAlerts.recipientUserId, user.id));
  }

  if (options.unreadOnly) {
    conditions.push(isNull(attendanceAlerts.readAt));
  }

  const limit =
    typeof options.limit === "number" && Number.isFinite(options.limit)
      ? Math.min(Math.max(Math.trunc(options.limit), 1), 200)
      : 100;

  const rows = await db
    .select({
      id: attendanceAlerts.id,
      schoolId: attendanceAlerts.schoolId,
      studentId: attendanceAlerts.studentId,
      studentName: studentUsers.name,
      admissionNumber: students.admissionNumber,
      classId: attendanceAlerts.classId,
      sectionId: attendanceAlerts.sectionId,
      className: classes.name,
      sectionName: sections.name,
      recipientUserId: attendanceAlerts.recipientUserId,
      recipientName: recipientUsers.name,
      rule: attendanceAlerts.rule,
      month: attendanceAlerts.month,
      threshold: attendanceAlerts.threshold,
      absenceCount: attendanceAlerts.absenceCount,
      triggerDate: attendanceAlerts.triggerDate,
      readAt: attendanceAlerts.readAt,
      createdAt: attendanceAlerts.createdAt,
      updatedAt: attendanceAlerts.updatedAt,
    })
    .from(attendanceAlerts)
    .innerJoin(
      students,
      and(
        eq(attendanceAlerts.studentId, students.id),
        eq(students.schoolId, schoolId),
      ),
    )
    .innerJoin(
      studentUsers,
      and(
        eq(students.userId, studentUsers.id),
        eq(studentUsers.schoolId, schoolId),
      ),
    )
    .innerJoin(
      recipientUsers,
      and(
        eq(attendanceAlerts.recipientUserId, recipientUsers.id),
        eq(recipientUsers.schoolId, schoolId),
      ),
    )
    .leftJoin(
      classes,
      and(
        eq(attendanceAlerts.classId, classes.id),
        eq(classes.schoolId, schoolId),
      ),
    )
    .leftJoin(
      sections,
      and(
        eq(attendanceAlerts.sectionId, sections.id),
        eq(sections.schoolId, schoolId),
      ),
    )
    .where(and(...conditions))
    .orderBy(desc(attendanceAlerts.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    ...row,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}
