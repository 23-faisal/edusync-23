import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { can } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import {
  academicSessions,
  classes,
  examResults,
  examSchedules,
  exams,
  gradingScales,
  sections,
  students,
  subjects,
  users,
} from "@/lib/db/schema";
import {
  canPublishResultSection,
  getViewableResultClassSections,
  resolveResultsActorScope,
  type ResultsActor,
} from "@/lib/results/scope";
import type {
  ResultsExamOption,
  ResultsSectionOption,
  ResultsStudentRow,
  ResultsWorkspace,
  ResultsWorkspaceSelection,
} from "@/lib/results/types";

export type { ResultsActor } from "@/lib/results/scope";

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

function toIsoString(value: unknown): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  return String(value);
}

function emptyWorkspace(): ResultsWorkspace {
  return {
    exams: [],
    sections: [],
    selectedExam: null,
    selectedSection: null,
    schedules: [],
    students: [],
    gradingScaleName: null,
    hasUnavailableSelection: false,
    canPublishSelected: false,
    hasPublishedResults: false,
  };
}

export async function getResultsWorkspace(
  schoolId: string,
  actor: ResultsActor,
  selection: ResultsWorkspaceSelection = {},
): Promise<ResultsWorkspace> {
  if (
    !isUuid(schoolId) ||
    !can(
      { role: actor.role, isGuest: actor.isGuest },
      "result.draft.view",
    )
  ) {
    return emptyWorkspace();
  }

  const scope = await resolveResultsActorScope(db, schoolId, actor);
  const viewablePairs = getViewableResultClassSections(scope);

  if (viewablePairs !== null && viewablePairs.length === 0) {
    return emptyWorkspace();
  }

  const examRows = await db
    .select({
      id: exams.id,
      name: exams.name,
      status: exams.status,
      academicSessionName: academicSessions.name,
      startDate: exams.startDate,
      endDate: exams.endDate,
    })
    .from(exams)
    .innerJoin(
      academicSessions,
      and(
        eq(exams.academicSessionId, academicSessions.id),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
    .where(eq(exams.schoolId, schoolId))
    .orderBy(
      desc(academicSessions.isActive),
      desc(academicSessions.startDate),
      asc(exams.name),
    );

  const sectionRows = await db
    .select({
      id: sections.id,
      classId: sections.classId,
      className: classes.name,
      name: sections.name,
    })
    .from(sections)
    .innerJoin(
      classes,
      and(
        eq(sections.classId, classes.id),
        eq(classes.schoolId, schoolId),
      ),
    )
    .where(eq(sections.schoolId, schoolId))
    .orderBy(asc(classes.name), asc(sections.name));

  const allSections: ResultsSectionOption[] = sectionRows;
  const sectionOptions =
    viewablePairs === null
      ? allSections
      : allSections.filter((section) =>
          viewablePairs.some(
            (pair) =>
              pair.classId === section.classId &&
              pair.sectionId === section.id,
          ),
        );

  let hasUnavailableSelection = false;

  const requestedExamId = selection.examId?.trim() ?? "";
  const requestedSectionId = selection.sectionId?.trim() ?? "";

  let selectedExam: ResultsExamOption | null = null;

  if (requestedExamId) {
    selectedExam =
      examRows.find((exam) => exam.id === requestedExamId) ?? null;

    if (!selectedExam) {
      hasUnavailableSelection = true;
    }
  } else {
    selectedExam = examRows[0] ?? null;
  }

  let selectedSection: ResultsSectionOption | null = null;

  if (requestedSectionId) {
    selectedSection =
      sectionOptions.find(
        (section) => section.id === requestedSectionId,
      ) ?? null;

    if (!selectedSection) {
      hasUnavailableSelection = true;
      selectedSection = sectionOptions[0] ?? null;
    }
  } else {
    selectedSection = sectionOptions[0] ?? null;
  }

  let schedules: ResultsWorkspace["schedules"] = [];
  let studentRows: ResultsStudentRow[] = [];
  let gradingScaleName: string | null = null;

  if (selectedExam && selectedSection) {
    schedules = await db
      .select({
        id: examSchedules.id,
        subjectId: subjects.id,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        examDate: examSchedules.examDate,
        maxMarks: examSchedules.maxMarks,
        passingMarks: examSchedules.passingMarks,
      })
      .from(examSchedules)
      .innerJoin(
        subjects,
        and(
          eq(examSchedules.subjectId, subjects.id),
          eq(subjects.schoolId, schoolId),
        ),
      )
      .where(
        and(
          eq(examSchedules.schoolId, schoolId),
          eq(examSchedules.examId, selectedExam.id),
          eq(examSchedules.classId, selectedSection.classId),
        ),
      )
      .orderBy(asc(subjects.name), asc(examSchedules.examDate));

    const rosterRows = await db
      .select({
        id: students.id,
        userId: students.userId,
        name: users.name,
        admissionNumber: students.admissionNumber,
        resultId: examResults.id,
        resultTotalMarks: examResults.totalMarks,
        resultObtainedMarks: examResults.obtainedMarks,
        resultPercentage: examResults.percentage,
        resultGrade: examResults.grade,
        resultGradePoint: examResults.gradePoint,
        resultStatus: examResults.status,
        resultPublicationStatus: examResults.publicationStatus,
        resultPublishedAt: examResults.publishedAt,
        resultPublishedById: examResults.publishedById,
        resultUpdatedAt: examResults.updatedAt,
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
        examResults,
        and(
          eq(examResults.schoolId, schoolId),
          eq(examResults.examId, selectedExam.id),
          eq(examResults.studentId, students.id),
        ),
      )
      .where(
        and(
          eq(students.schoolId, schoolId),
          eq(students.classId, selectedSection.classId),
          eq(students.sectionId, selectedSection.id),
          eq(students.status, "active"),
        ),
      )
      .orderBy(asc(users.name));

    studentRows = rosterRows.map((row) => ({
      id: row.id,
      userId: row.userId,
      name: row.name,
      admissionNumber: row.admissionNumber,
      result: row.resultId
        ? {
            id: row.resultId,
            totalMarks: row.resultTotalMarks ?? 0,
            obtainedMarks: row.resultObtainedMarks ?? 0,
            percentage: row.resultPercentage ?? 0,
            grade: row.resultGrade ?? null,
            gradePoint: row.resultGradePoint ?? null,
            status: row.resultStatus ?? "incomplete",
            publicationStatus: row.resultPublicationStatus ?? "draft",
            publishedAt: toIsoString(row.resultPublishedAt),
            publishedById: row.resultPublishedById ?? null,
            updatedAt: toIsoString(row.resultUpdatedAt) ?? "",
          }
        : null,
    }));

    const [activeScale] = await db
      .select({
        id: gradingScales.id,
        name: gradingScales.name,
      })
      .from(gradingScales)
      .where(
        and(
          eq(gradingScales.schoolId, schoolId),
          eq(gradingScales.isActive, true),
        ),
      )
      .limit(1);

    gradingScaleName = activeScale?.name ?? null;
  }

  return {
    exams: examRows,
    sections: sectionOptions,
    selectedExam,
    selectedSection,
    schedules,
    students: studentRows,
    gradingScaleName,
    hasUnavailableSelection,
    canPublishSelected:
      selectedSection !== null &&
      canPublishResultSection(scope, {
        classId: selectedSection.classId,
        sectionId: selectedSection.id,
      }),
    hasPublishedResults: studentRows.some(
      (student) => student.result?.publicationStatus === "published",
    ),
  };
}
