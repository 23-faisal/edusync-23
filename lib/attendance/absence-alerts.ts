import "server-only";

import { and, eq, gte, lte } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import { isoDateSchema } from "@/lib/academic/validation";
import {
  addIsoDays,
  countConsecutiveAbsentSchoolDays,
  countMonthlyAbsentSchoolDays,
  getMonthDateRange,
  getMonthKey,
  isExpectedSchoolDay,
  type SchoolDayConfig,
} from "@/lib/attendance/school-days";
import { db } from "@/lib/db";
import {
  attendanceAlerts,
  auditLogs,
  classAssignments,
  schoolHolidays,
  schools,
  studentAttendance,
  students,
  teachers,
  users,
  type AttendanceAlertRule,
} from "@/lib/db/schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const recipientUsers = alias(users, "absence_alert_recipient_users");

export type StudentAbsenceEvaluationInput = {
  schoolId: string;
  studentId: string;
  date: string;
  actorId?: string | null;
};

export type CreatedAttendanceAlert = {
  id: string;
  rule: AttendanceAlertRule;
  month: string;
  threshold: number;
  absenceCount: number;
  triggerDate: string;
  recipientUserId: string;
  recipientName: string;
  studentId: string;
  studentName: string;
};

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

export async function evaluateStudentAbsenceAlertsInTransaction(
  tx: Transaction,
  input: StudentAbsenceEvaluationInput,
): Promise<CreatedAttendanceAlert[]> {
  const { schoolId, studentId, date } = input;

  if (
    !isUuid(schoolId) ||
    !isUuid(studentId) ||
    !isoDateSchema.safeParse(date).success
  ) {
    return [];
  }

  const monthKey = getMonthKey(date);
  const monthRange = monthKey ? getMonthDateRange(monthKey) : null;

  if (!monthKey || !monthRange) {
    return [];
  }

  const [student] = await tx
    .select({
      id: students.id,
      name: users.name,
      admissionNumber: students.admissionNumber,
      classId: students.classId,
      sectionId: students.sectionId,
    })
    .from(students)
    .innerJoin(
      users,
      and(eq(students.userId, users.id), eq(users.schoolId, schoolId)),
    )
    .where(
      and(eq(students.id, studentId), eq(students.schoolId, schoolId)),
    )
    .limit(1);

  if (!student || !student.classId || !student.sectionId) {
    return [];
  }

  const [recipient] = await tx
    .select({
      userId: teachers.userId,
      name: recipientUsers.name,
    })
    .from(classAssignments)
    .innerJoin(
      teachers,
      and(
        eq(classAssignments.teacherId, teachers.id),
        eq(teachers.schoolId, schoolId),
      ),
    )
    .innerJoin(
      recipientUsers,
      and(
        eq(teachers.userId, recipientUsers.id),
        eq(recipientUsers.schoolId, schoolId),
        eq(recipientUsers.isActive, true),
      ),
    )
    .where(
      and(
        eq(classAssignments.schoolId, schoolId),
        eq(classAssignments.classId, student.classId),
        eq(classAssignments.sectionId, student.sectionId),
      ),
    )
    .limit(1);

  if (!recipient) {
    return [];
  }

  const [school] = await tx
    .select({
      workingDays: schools.workingDays,
    })
    .from(schools)
    .where(and(eq(schools.id, schoolId), eq(schools.status, "active")))
    .limit(1);

  if (!school) {
    return [];
  }

  const holidayRows = await tx
    .select({
      date: schoolHolidays.date,
    })
    .from(schoolHolidays)
    .where(eq(schoolHolidays.schoolId, schoolId));

  const dayConfig: SchoolDayConfig = {
    workingDays: school.workingDays ?? [],
    holidays: holidayRows.map((holiday) => holiday.date),
  };

  if (!isExpectedSchoolDay(date, dayConfig)) {
    return [];
  }

  const lookbackStart = addIsoDays(date, -62) ?? monthRange.startDate;
  const rangeStart =
    lookbackStart < monthRange.startDate
      ? lookbackStart
      : monthRange.startDate;

  const attendanceRows = await tx
    .select({
      date: studentAttendance.date,
      status: studentAttendance.status,
    })
    .from(studentAttendance)
    .where(
      and(
        eq(studentAttendance.schoolId, schoolId),
        eq(studentAttendance.studentId, studentId),
        gte(studentAttendance.date, rangeStart),
        lte(studentAttendance.date, date),
      ),
    );

  const attendanceByDate = new Map(
    attendanceRows.map((row) => [row.date, row.status]),
  );

  if (attendanceByDate.get(date) !== "absent") {
    return [];
  }

  const candidates: Array<{
    rule: AttendanceAlertRule;
    threshold: number;
    absenceCount: number;
  }> = [];
  const consecutiveCount = countConsecutiveAbsentSchoolDays(
    date,
    attendanceByDate,
    dayConfig,
  );

  if (consecutiveCount >= 2) {
    candidates.push({
      rule: "consecutive",
      threshold: 2,
      absenceCount: consecutiveCount,
    });
  }

  const monthlyCount = countMonthlyAbsentSchoolDays(
    monthKey,
    attendanceByDate,
    dayConfig,
  );

  if (monthlyCount >= 3) {
    candidates.push({
      rule: "monthly",
      threshold: 3,
      absenceCount: monthlyCount,
    });
  }

  if (candidates.length === 0) {
    return [];
  }

  const createdAlerts: CreatedAttendanceAlert[] = [];

  for (const candidate of candidates) {
    const inserted = await tx
      .insert(attendanceAlerts)
      .values({
        schoolId,
        studentId,
        recipientUserId: recipient.userId,
        classId: student.classId,
        sectionId: student.sectionId,
        rule: candidate.rule,
        month: monthKey,
        threshold: candidate.threshold,
        absenceCount: candidate.absenceCount,
        triggerDate: date,
      })
      .onConflictDoNothing()
      .returning({ id: attendanceAlerts.id });

    const insertedRow = inserted[0];

    if (!insertedRow) {
      continue;
    }

    const createdAlert: CreatedAttendanceAlert = {
      id: insertedRow.id,
      rule: candidate.rule,
      month: monthKey,
      threshold: candidate.threshold,
      absenceCount: candidate.absenceCount,
      triggerDate: date,
      recipientUserId: recipient.userId,
      recipientName: recipient.name,
      studentId,
      studentName: student.name,
    };

    createdAlerts.push(createdAlert);

    await tx.insert(auditLogs).values({
      schoolId,
      actorId: input.actorId ?? null,
      action: "attendance.absence_alert.created",
      entityType: "attendance_alert",
      entityId: insertedRow.id,
      metadata: {
        alertId: insertedRow.id,
        studentId,
        studentName: student.name,
        admissionNumber: student.admissionNumber,
        classId: student.classId,
        sectionId: student.sectionId,
        recipientUserId: recipient.userId,
        recipientName: recipient.name,
        rule: candidate.rule,
        month: monthKey,
        threshold: candidate.threshold,
        absenceCount: candidate.absenceCount,
        triggerDate: date,
      },
    });
  }

  return createdAlerts;
}

export async function evaluateStudentAbsenceAlerts(
  input: StudentAbsenceEvaluationInput,
): Promise<CreatedAttendanceAlert[]> {
  if (
    !isUuid(input.schoolId) ||
    !isUuid(input.studentId) ||
    !isoDateSchema.safeParse(input.date).success
  ) {
    return [];
  }

  return db.transaction((tx) =>
    evaluateStudentAbsenceAlertsInTransaction(tx, input),
  );
}
