import "server-only";

import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  academicSessions,
  classAssignments,
  classes,
  examSchedules,
  exams,
  parents,
  studentParents,
  students,
  subjects,
  teacherAssignments,
  teachers,
} from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";
import type { ExamListRow, ExamScheduleRow } from "@/lib/exams/types";

export type { ExamListRow, ExamScheduleRow } from "@/lib/exams/types";

export type ExamActor = {
  id: string;
  role: UserRole;
  isGuest?: boolean;
};

export type ExamsWithSchedules = {
  exams: ExamListRow[];
  schedules: ExamScheduleRow[];
};

const FULL_EXAM_VIEW_ROLES: readonly UserRole[] = [
  "admin",
  "super_admin",
  "accounts",
];

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

/**
 * Returns null when the actor can view every class in the active school.
 * Teachers (class teachers and subject teachers) are restricted to classes
 * where they have a class or subject assignment. Students and parents are
 * restricted to their own or linked children's classes.
 */
export async function getVisibleExamClassIds(
  schoolId: string,
  actor: ExamActor,
): Promise<string[] | null> {
  if (!isUuid(schoolId)) {
    return [];
  }

  if (FULL_EXAM_VIEW_ROLES.includes(actor.role)) {
    return null;
  }

  if (!isUuid(actor.id)) {
    return [];
  }

  if (actor.role === "class_teacher" || actor.role === "teacher") {
    const [teacher] = await db
      .select({ id: teachers.id })
      .from(teachers)
      .where(
        and(
          eq(teachers.userId, actor.id),
          eq(teachers.schoolId, schoolId),
        ),
      )
      .limit(1);

    if (!teacher) {
      return [];
    }

    const [classRows, subjectRows] = await Promise.all([
      db
        .select({ classId: classAssignments.classId })
        .from(classAssignments)
        .where(
          and(
            eq(classAssignments.teacherId, teacher.id),
            eq(classAssignments.schoolId, schoolId),
          ),
        ),
      db
        .select({ classId: teacherAssignments.classId })
        .from(teacherAssignments)
        .where(
          and(
            eq(teacherAssignments.teacherId, teacher.id),
            eq(teacherAssignments.schoolId, schoolId),
          ),
        ),
    ]);

    return unique(
      [...classRows, ...subjectRows]
        .map((row) => row.classId)
        .filter((classId): classId is string => Boolean(classId)),
    );
  }

  if (actor.role === "student") {
    const [student] = await db
      .select({ classId: students.classId })
      .from(students)
      .where(
        and(
          eq(students.userId, actor.id),
          eq(students.schoolId, schoolId),
        ),
      )
      .limit(1);

    return student?.classId ? [student.classId] : [];
  }

  if (actor.role === "parent") {
    const rows = await db
      .select({ classId: students.classId })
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
      .where(
        and(
          eq(parents.userId, actor.id),
          eq(parents.schoolId, schoolId),
        ),
      );

    return unique(
      rows
        .map((row) => row.classId)
        .filter((classId): classId is string => Boolean(classId)),
    );
  }

  return [];
}

export async function getExamsWithSchedules(
  schoolId: string,
  actor: ExamActor,
): Promise<ExamsWithSchedules> {
  if (!isUuid(schoolId)) {
    return { exams: [], schedules: [] };
  }

  const allowedClassIds = await getVisibleExamClassIds(schoolId, actor);

  if (allowedClassIds !== null && allowedClassIds.length === 0) {
    return { exams: [], schedules: [] };
  }

  const scheduleConditions = [eq(examSchedules.schoolId, schoolId)];

  if (allowedClassIds !== null) {
    scheduleConditions.push(
      inArray(examSchedules.classId, allowedClassIds),
    );
  }

  const scheduleRows = await db
    .select({
      id: examSchedules.id,
      examId: examSchedules.examId,
      examName: exams.name,
      examStatus: exams.status,
      classId: examSchedules.classId,
      className: classes.name,
      subjectId: examSchedules.subjectId,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      examDate: examSchedules.examDate,
      startTime: examSchedules.startTime,
      durationMinutes: examSchedules.durationMinutes,
      room: examSchedules.room,
      maxMarks: examSchedules.maxMarks,
      passingMarks: examSchedules.passingMarks,
    })
    .from(examSchedules)
    .innerJoin(
      exams,
      and(
        eq(examSchedules.examId, exams.id),
        eq(exams.schoolId, schoolId),
      ),
    )
    .innerJoin(
      classes,
      and(
        eq(examSchedules.classId, classes.id),
        eq(classes.schoolId, schoolId),
      ),
    )
    .innerJoin(
      subjects,
      and(
        eq(examSchedules.subjectId, subjects.id),
        eq(subjects.schoolId, schoolId),
      ),
    )
    .where(and(...scheduleConditions))
    .orderBy(
      asc(examSchedules.examDate),
      asc(examSchedules.startTime),
      asc(classes.name),
      asc(subjects.name),
    );

  const scheduleCounts = new Map<string, number>();

  for (const schedule of scheduleRows) {
    scheduleCounts.set(
      schedule.examId,
      (scheduleCounts.get(schedule.examId) ?? 0) + 1,
    );
  }

  const examConditions = [eq(exams.schoolId, schoolId)];

  if (allowedClassIds !== null) {
    const visibleExamIds = unique(
      scheduleRows.map((schedule) => schedule.examId),
    );

    if (visibleExamIds.length === 0) {
      return { exams: [], schedules: [] };
    }

    examConditions.push(inArray(exams.id, visibleExamIds));
  }

  const examRows = await db
    .select({
      id: exams.id,
      academicSessionId: exams.academicSessionId,
      academicSessionName: academicSessions.name,
      name: exams.name,
      description: exams.description,
      startDate: exams.startDate,
      endDate: exams.endDate,
      status: exams.status,
    })
    .from(exams)
    .innerJoin(
      academicSessions,
      and(
        eq(exams.academicSessionId, academicSessions.id),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
    .where(and(...examConditions))
    .orderBy(
      desc(academicSessions.isActive),
      desc(academicSessions.startDate),
      asc(exams.startDate),
      asc(exams.name),
    );

  return {
    exams: examRows.map((exam) => ({
      ...exam,
      scheduleCount: scheduleCounts.get(exam.id) ?? 0,
    })),
    schedules: scheduleRows,
  };
}
