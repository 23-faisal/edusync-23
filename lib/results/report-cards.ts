import "server-only";

import { and, asc, desc, eq, or, type SQL } from "drizzle-orm";
import { z } from "zod";

import { can } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import {
  academicSessions,
  classes,
  examResults,
  examSchedules,
  exams,
  marks,
  parents,
  sections,
  studentParents,
  students,
  subjects,
  users,
  type UserRole,
} from "@/lib/db/schema";
import {
  canViewResultSection,
  getViewableResultClassSections,
  resolveResultsActorScope,
  type ResultsActorScope,
} from "@/lib/results/scope";

export type ReportCardMode = "self" | "linked_children" | "school";

export type ReportCardActor = {
  id: string;
  role: UserRole;
  isGuest?: boolean;
};

export type ReportCardExamOption = {
  id: string;
  name: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  academicSessionName: string;
};

export type ReportCardStudentOption = {
  id: string;
  name: string;
  admissionNumber: string;
  status: string;
  className: string | null;
  sectionName: string | null;
};

export type ReportCardSubject = {
  id: string;
  subjectName: string;
  subjectCode: string;
  examDate: string;
  maxMarks: number;
  passingMarks: number;
  marksObtained: number;
  isAbsent: boolean;
  remarks: string | null;
};

export type ReportCardSummaryRow = {
  resultId: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  grade: string | null;
  gradePoint: number | null;
  status: string;
  publicationStatus: string;
  publishedAt: string | null;
};

export type ReportCard = {
  resultId: string;
  examId: string;
  examName: string;
  examStatus: string;
  examStartDate: string | null;
  examEndDate: string | null;
  academicSessionName: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  grade: string | null;
  gradePoint: number | null;
  status: string;
  publicationStatus: string;
  publishedAt: string | null;
  updatedAt: string;
  subjects: ReportCardSubject[];
};

export type ReportCardsWorkspace = {
  mode: ReportCardMode;
  exams: ReportCardExamOption[];
  students: ReportCardStudentOption[];
  selectedExam: ReportCardExamOption | null;
  selectedStudent: ReportCardStudentOption | null;
  reportCard: ReportCard | null;
  results: ReportCardSummaryRow[];
  hasUnavailableSelection: boolean;
};

export type ReportCardsSelection = {
  examId?: string;
  studentId?: string;
};

type ScopedStudentRow = {
  id: string;
  name: string;
  admissionNumber: string;
  status: string;
  classId: string | null;
  sectionId: string | null;
  className: string | null;
  sectionName: string | null;
};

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

export function getReportCardMode(role: UserRole): ReportCardMode {
  if (role === "student") {
    return "self";
  }

  if (role === "parent") {
    return "linked_children";
  }

  return "school";
}

function emptyWorkspace(mode: ReportCardMode): ReportCardsWorkspace {
  return {
    mode,
    exams: [],
    students: [],
    selectedExam: null,
    selectedStudent: null,
    reportCard: null,
    results: [],
    hasUnavailableSelection: false,
  };
}

function toStudentOption(row: ScopedStudentRow): ReportCardStudentOption {
  return {
    id: row.id,
    name: row.name,
    admissionNumber: row.admissionNumber,
    status: row.status,
    className: row.className,
    sectionName: row.sectionName,
  };
}

function scopedStudentColumns() {
  return {
    id: students.id,
    name: users.name,
    admissionNumber: students.admissionNumber,
    status: students.status,
    classId: students.classId,
    sectionId: students.sectionId,
    className: classes.name,
    sectionName: sections.name,
  };
}

function examOptionColumns() {
  return {
    id: exams.id,
    name: exams.name,
    status: exams.status,
    startDate: exams.startDate,
    endDate: exams.endDate,
    academicSessionName: academicSessions.name,
  };
}

function selectExamOptions(schoolId: string) {
  return db
    .select(examOptionColumns())
    .from(exams)
    .innerJoin(
      academicSessions,
      and(
        eq(exams.academicSessionId, academicSessions.id),
        eq(academicSessions.schoolId, schoolId),
      ),
    );
}

function canSeeDraftResultForStudent(
  actor: ReportCardActor,
  scope: ResultsActorScope | null,
  student: ScopedStudentRow,
): boolean {
  if (actor.role !== "teacher" && actor.role !== "class_teacher") {
    return true;
  }

  if (!scope || !student.classId || !student.sectionId) {
    return false;
  }

  return canViewResultSection(scope, {
    classId: student.classId,
    sectionId: student.sectionId,
  });
}

function staffPublicationFilter(
  actor: ReportCardActor,
  scope: ResultsActorScope | null,
): SQL | undefined {
  if (actor.role === "accounts") {
    return eq(examResults.publicationStatus, "published");
  }

  if (actor.role !== "teacher" && actor.role !== "class_teacher") {
    return undefined;
  }

  const viewablePairs = scope
    ? getViewableResultClassSections(scope)
    : [];
  const pairs = viewablePairs ?? [];

  if (pairs.length === 0) {
    return eq(examResults.publicationStatus, "published");
  }

  const sectionFilters = pairs.flatMap((pair) => {
    const filter = and(
      eq(students.classId, pair.classId),
      eq(students.sectionId, pair.sectionId),
    );

    return filter ? [filter] : [];
  });

  const draftFilter =
    sectionFilters.length > 0 ? or(...sectionFilters) : undefined;

  if (!draftFilter) {
    return eq(examResults.publicationStatus, "published");
  }

  return or(
    eq(examResults.publicationStatus, "published"),
    and(eq(examResults.publicationStatus, "draft"), draftFilter),
  );
}

export async function getReportCardsWorkspace(
  schoolId: string,
  actor: ReportCardActor,
  selection: ReportCardsSelection = {},
): Promise<ReportCardsWorkspace> {
  const mode = getReportCardMode(actor.role);

  if (
    !isUuid(schoolId) ||
    !can({ role: actor.role, isGuest: actor.isGuest }, "result.view")
  ) {
    return emptyWorkspace(mode);
  }

  const requestedExamId = selection.examId?.trim() ?? "";
  const requestedStudentId = selection.studentId?.trim() ?? "";
  let hasUnavailableSelection = false;
  let scopedStudents: ScopedStudentRow[] = [];
  let scope: ResultsActorScope | null = null;
  let selectedStudentRow: ScopedStudentRow | null = null;

  if (mode === "self") {
    if (!isUuid(actor.id)) {
      return emptyWorkspace(mode);
    }

    const rows: ScopedStudentRow[] = await db
      .select(scopedStudentColumns())
      .from(students)
      .innerJoin(
        users,
        and(
          eq(students.userId, users.id),
          eq(users.schoolId, schoolId),
        ),
      )
      .leftJoin(
        classes,
        and(
          eq(students.classId, classes.id),
          eq(classes.schoolId, schoolId),
        ),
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
          eq(students.schoolId, schoolId),
          eq(students.userId, actor.id),
        ),
      )
      .limit(1);

    scopedStudents = rows;

    if (rows.length === 0) {
      return emptyWorkspace(mode);
    }

    const ownStudent = rows[0]!;

    if (requestedStudentId && requestedStudentId !== ownStudent.id) {
      return {
        ...emptyWorkspace(mode),
        hasUnavailableSelection: true,
      };
    }

    selectedStudentRow = ownStudent;
  } else if (mode === "linked_children") {
    if (!isUuid(actor.id)) {
      return emptyWorkspace(mode);
    }

    scopedStudents = await db
      .select(scopedStudentColumns())
      .from(studentParents)
      .innerJoin(
        parents,
        and(
          eq(studentParents.parentId, parents.id),
          eq(parents.schoolId, schoolId),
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
        and(
          eq(students.userId, users.id),
          eq(users.schoolId, schoolId),
        ),
      )
      .leftJoin(
        classes,
        and(
          eq(students.classId, classes.id),
          eq(classes.schoolId, schoolId),
        ),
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
          eq(studentParents.schoolId, schoolId),
          eq(parents.userId, actor.id),
        ),
      )
      .orderBy(asc(users.name));

    if (scopedStudents.length === 0) {
      return emptyWorkspace(mode);
    }

    if (requestedStudentId) {
      selectedStudentRow =
        scopedStudents.find((student) => student.id === requestedStudentId) ??
        null;

      if (!selectedStudentRow) {
        return {
          ...emptyWorkspace(mode),
          students: scopedStudents.map(toStudentOption),
          hasUnavailableSelection: true,
        };
      }
    } else {
      selectedStudentRow = scopedStudents[0] ?? null;
    }
  } else {
    if (actor.role === "teacher" || actor.role === "class_teacher") {
      scope = await resolveResultsActorScope(db, schoolId, actor);
    }

    scopedStudents = await db
      .select(scopedStudentColumns())
      .from(students)
      .innerJoin(
        users,
        and(
          eq(students.userId, users.id),
          eq(users.schoolId, schoolId),
        ),
      )
      .leftJoin(
        classes,
        and(
          eq(students.classId, classes.id),
          eq(classes.schoolId, schoolId),
        ),
      )
      .leftJoin(
        sections,
        and(
          eq(students.sectionId, sections.id),
          eq(sections.schoolId, schoolId),
        ),
      )
      .where(eq(students.schoolId, schoolId))
      .orderBy(asc(users.name));

    if (requestedStudentId) {
      selectedStudentRow =
        scopedStudents.find((student) => student.id === requestedStudentId) ??
        null;

      if (!selectedStudentRow) {
        hasUnavailableSelection = true;
      }
    }
  }

  let examOptions: ReportCardExamOption[] = [];

  if (mode !== "school" && selectedStudentRow) {
    examOptions = await db
      .select(examOptionColumns())
      .from(examResults)
      .innerJoin(
        exams,
        and(
          eq(examResults.examId, exams.id),
          eq(exams.schoolId, schoolId),
        ),
      )
      .innerJoin(
        academicSessions,
        and(
          eq(exams.academicSessionId, academicSessions.id),
          eq(academicSessions.schoolId, schoolId),
        ),
      )
      .where(
        and(
          eq(examResults.schoolId, schoolId),
          eq(examResults.studentId, selectedStudentRow.id),
          eq(examResults.publicationStatus, "published"),
        ),
      )
      .orderBy(desc(academicSessions.startDate), asc(exams.name));
  } else if (mode === "school") {
    examOptions = await selectExamOptions(schoolId)
      .where(eq(exams.schoolId, schoolId))
      .orderBy(
        desc(academicSessions.isActive),
        desc(academicSessions.startDate),
        asc(exams.name),
      );
  }

  let selectedExam: ReportCardExamOption | null = null;

  if (requestedExamId) {
    selectedExam =
      examOptions.find((exam) => exam.id === requestedExamId) ?? null;

    if (!selectedExam) {
      hasUnavailableSelection = true;
    }
  } else {
    selectedExam = examOptions[0] ?? null;
  }

  let reportCard: ReportCard | null = null;

  if (selectedExam && selectedStudentRow) {
    const restrictToPublished =
      mode !== "school" ||
      actor.role === "accounts" ||
      !canSeeDraftResultForStudent(actor, scope, selectedStudentRow);

    const resultConditions = [
      eq(examResults.schoolId, schoolId),
      eq(examResults.examId, selectedExam.id),
      eq(examResults.studentId, selectedStudentRow.id),
    ];

    if (restrictToPublished) {
      resultConditions.push(
        eq(examResults.publicationStatus, "published"),
      );
    }

    const [resultRow] = await db
      .select({
        id: examResults.id,
        totalMarks: examResults.totalMarks,
        obtainedMarks: examResults.obtainedMarks,
        percentage: examResults.percentage,
        grade: examResults.grade,
        gradePoint: examResults.gradePoint,
        status: examResults.status,
        publicationStatus: examResults.publicationStatus,
        publishedAt: examResults.publishedAt,
        updatedAt: examResults.updatedAt,
      })
      .from(examResults)
      .where(and(...resultConditions))
      .limit(1);

    if (resultRow) {
      const subjectRows = await db
        .select({
          id: marks.id,
          subjectName: subjects.name,
          subjectCode: subjects.code,
          examDate: examSchedules.examDate,
          maxMarks: examSchedules.maxMarks,
          passingMarks: examSchedules.passingMarks,
          marksObtained: marks.marksObtained,
          isAbsent: marks.isAbsent,
          remarks: marks.remarks,
        })
        .from(marks)
        .innerJoin(
          examSchedules,
          and(
            eq(marks.examScheduleId, examSchedules.id),
            eq(examSchedules.schoolId, schoolId),
          ),
        )
        .innerJoin(
          subjects,
          and(
            eq(examSchedules.subjectId, subjects.id),
            eq(subjects.schoolId, schoolId),
          ),
        )
        .where(
          and(
            eq(marks.schoolId, schoolId),
            eq(marks.studentId, selectedStudentRow.id),
            eq(examSchedules.examId, selectedExam.id),
          ),
        )
        .orderBy(
          asc(subjects.name),
          asc(examSchedules.examDate),
          asc(marks.id),
        );

      reportCard = {
        resultId: resultRow.id,
        examId: selectedExam.id,
        examName: selectedExam.name,
        examStatus: selectedExam.status,
        examStartDate: selectedExam.startDate,
        examEndDate: selectedExam.endDate,
        academicSessionName: selectedExam.academicSessionName,
        studentId: selectedStudentRow.id,
        studentName: selectedStudentRow.name,
        admissionNumber: selectedStudentRow.admissionNumber,
        className: selectedStudentRow.className,
        sectionName: selectedStudentRow.sectionName,
        totalMarks: resultRow.totalMarks,
        obtainedMarks: resultRow.obtainedMarks,
        percentage: resultRow.percentage,
        grade: resultRow.grade,
        gradePoint: resultRow.gradePoint,
        status: resultRow.status,
        publicationStatus: resultRow.publicationStatus,
        publishedAt: toIsoString(resultRow.publishedAt),
        updatedAt: toIsoString(resultRow.updatedAt) ?? "",
        subjects: subjectRows,
      };
    }
  }

  let results: ReportCardSummaryRow[] = [];

  if (mode === "school" && selectedExam) {
    const summaryConditions = [
      eq(examResults.schoolId, schoolId),
      eq(examResults.examId, selectedExam.id),
    ];
    const publicationFilter = staffPublicationFilter(actor, scope);

    if (publicationFilter) {
      summaryConditions.push(publicationFilter);
    }

    const summaryRows = await db
      .select({
        resultId: examResults.id,
        studentId: students.id,
        studentName: users.name,
        admissionNumber: students.admissionNumber,
        className: classes.name,
        sectionName: sections.name,
        totalMarks: examResults.totalMarks,
        obtainedMarks: examResults.obtainedMarks,
        percentage: examResults.percentage,
        grade: examResults.grade,
        gradePoint: examResults.gradePoint,
        status: examResults.status,
        publicationStatus: examResults.publicationStatus,
        publishedAt: examResults.publishedAt,
      })
      .from(examResults)
      .innerJoin(
        students,
        and(
          eq(examResults.studentId, students.id),
          eq(students.schoolId, schoolId),
        ),
      )
      .innerJoin(
        users,
        and(
          eq(students.userId, users.id),
          eq(users.schoolId, schoolId),
        ),
      )
      .leftJoin(
        classes,
        and(
          eq(students.classId, classes.id),
          eq(classes.schoolId, schoolId),
        ),
      )
      .leftJoin(
        sections,
        and(
          eq(students.sectionId, sections.id),
          eq(sections.schoolId, schoolId),
        ),
      )
      .where(and(...summaryConditions))
      .orderBy(
        asc(classes.name),
        asc(sections.name),
        asc(users.name),
      );

    results = summaryRows.map((row) => ({
      ...row,
      publishedAt: toIsoString(row.publishedAt),
    }));
  }

  return {
    mode,
    exams: examOptions,
    students: scopedStudents.map(toStudentOption),
    selectedExam,
    selectedStudent: selectedStudentRow
      ? toStudentOption(selectedStudentRow)
      : null,
    reportCard,
    results,
    hasUnavailableSelection,
  };
}
