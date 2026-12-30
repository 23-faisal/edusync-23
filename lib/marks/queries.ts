import "server-only";

import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  classes,
  examResults,
  examSchedules,
  exams,
  marks,
  sections,
  students,
  subjects,
  users,
} from "@/lib/db/schema";
import {
  canAccessMarksSchedule,
  getAllowedMarksScheduleClassIds,
  getAllowedMarksSectionIds,
  resolveMarksActorScope,
  type MarksActor,
} from "@/lib/marks/scope";
import type {
  MarksRosterStudent,
  MarksScheduleOption,
  MarksSectionOption,
  MarksWorkspace,
  MarksWorkspaceSelection,
} from "@/lib/marks/types";

export type { MarksActor } from "@/lib/marks/scope";

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

function emptyWorkspace(): MarksWorkspace {
  return {
    schedules: [],
    selectedSchedule: null,
    sections: [],
    selectedSection: null,
    roster: [],
    hasUnavailableSelection: false,
    resultsPublished: false,
  };
}

export async function getMarksWorkspace(
  schoolId: string,
  actor: MarksActor,
  selection: MarksWorkspaceSelection = {},
): Promise<MarksWorkspace> {
  if (!isUuid(schoolId)) {
    return emptyWorkspace();
  }

  const scope = await resolveMarksActorScope(db, schoolId, actor);
  const allowedClassIds = getAllowedMarksScheduleClassIds(scope);

  if (allowedClassIds !== null && allowedClassIds.length === 0) {
    return emptyWorkspace();
  }

  const scheduleConditions = [eq(examSchedules.schoolId, schoolId)];

  if (allowedClassIds !== null) {
    scheduleConditions.push(inArray(examSchedules.classId, allowedClassIds));
  }

  const scheduleRows = await db
    .select({
      id: examSchedules.id,
      examId: examSchedules.examId,
      examName: exams.name,
      examStatus: exams.status,
      examDate: examSchedules.examDate,
      classId: examSchedules.classId,
      className: classes.name,
      subjectId: examSchedules.subjectId,
      subjectName: subjects.name,
      subjectCode: subjects.code,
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
      desc(examSchedules.examDate),
      asc(classes.name),
      asc(subjects.name),
    );

  const schedules: MarksScheduleOption[] = scheduleRows.filter((schedule) =>
    canAccessMarksSchedule(scope, schedule),
  );

  const requestedScheduleId = selection.scheduleId?.trim() ?? "";
  const requestedSectionId = selection.sectionId?.trim() ?? "";
  let hasUnavailableSelection = false;
  let selectedSchedule: MarksScheduleOption | null = null;

  if (requestedScheduleId) {
    selectedSchedule =
      schedules.find((schedule) => schedule.id === requestedScheduleId) ??
      null;

    if (!selectedSchedule) {
      hasUnavailableSelection = true;
    }
  } else {
    selectedSchedule = schedules[0] ?? null;
  }

  let sectionsForSchedule: MarksSectionOption[] = [];
  let selectedSection: MarksSectionOption | null = null;

  if (selectedSchedule) {
    const allowedSectionIds = getAllowedMarksSectionIds(
      scope,
      selectedSchedule,
    );

    if (allowedSectionIds === null || allowedSectionIds.length > 0) {
      const sectionConditions = [
        eq(sections.schoolId, schoolId),
        eq(sections.classId, selectedSchedule.classId),
      ];

      if (allowedSectionIds !== null) {
        sectionConditions.push(inArray(sections.id, allowedSectionIds));
      }

      const sectionRows = await db
        .select({
          id: sections.id,
          classId: sections.classId,
          name: sections.name,
          className: classes.name,
        })
        .from(sections)
        .innerJoin(
          classes,
          and(
            eq(sections.classId, classes.id),
            eq(classes.schoolId, schoolId),
          ),
        )
        .where(and(...sectionConditions))
        .orderBy(asc(sections.name));

      sectionsForSchedule = sectionRows;
    }

    selectedSection = requestedSectionId
      ? (sectionsForSchedule.find(
          (section) => section.id === requestedSectionId,
        ) ?? sectionsForSchedule[0] ?? null)
      : (sectionsForSchedule[0] ?? null);
  }

  let roster: MarksRosterStudent[] = [];
  let resultsPublished = false;

  if (selectedSchedule && selectedSection) {
    const rosterRows = await db
      .select({
        id: students.id,
        userId: students.userId,
        name: users.name,
        admissionNumber: students.admissionNumber,
        markId: marks.id,
        marksObtained: marks.marksObtained,
        isAbsent: marks.isAbsent,
        remarks: marks.remarks,
        enteredById: marks.enteredById,
        updatedAt: marks.updatedAt,
      })
      .from(students)
      .innerJoin(
        users,
        and(
          eq(students.userId, users.id),
          eq(users.schoolId, schoolId),
        ),
      )
      .leftJoin(
        marks,
        and(
          eq(marks.studentId, students.id),
          eq(marks.schoolId, schoolId),
          eq(marks.examScheduleId, selectedSchedule.id),
        ),
      )
      .where(
        and(
          eq(students.schoolId, schoolId),
          eq(students.classId, selectedSchedule.classId),
          eq(students.sectionId, selectedSection.id),
          eq(students.status, "active"),
        ),
      )
      .orderBy(asc(users.name));

    const [publishedResult] = await db
      .select({ id: examResults.id })
      .from(examResults)
      .innerJoin(
        students,
        and(
          eq(examResults.studentId, students.id),
          eq(students.schoolId, schoolId),
          eq(students.classId, selectedSchedule.classId),
          eq(students.sectionId, selectedSection.id),
        ),
      )
      .where(
        and(
          eq(examResults.schoolId, schoolId),
          eq(examResults.examId, selectedSchedule.examId),
          eq(examResults.publicationStatus, "published"),
        ),
      )
      .limit(1);

    resultsPublished = Boolean(publishedResult);

    roster = rosterRows.map((row) => ({
      id: row.id,
      userId: row.userId,
      name: row.name,
      admissionNumber: row.admissionNumber,
      mark: row.markId
        ? {
            id: row.markId,
            marksObtained: row.marksObtained ?? 0,
            isAbsent: Boolean(row.isAbsent),
            remarks: row.remarks ?? null,
            enteredById: row.enteredById ?? null,
            updatedAt:
              row.updatedAt instanceof Date
                ? row.updatedAt.toISOString()
                : String(row.updatedAt ?? ""),
          }
        : null,
    }));
  }

  return {
    schedules,
    selectedSchedule,
    sections: sectionsForSchedule,
    selectedSection,
    roster,
    hasUnavailableSelection,
    resultsPublished,
  };
}
