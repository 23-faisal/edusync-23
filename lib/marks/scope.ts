import { and, eq } from "drizzle-orm";
import { z } from "zod";

import type { db } from "@/lib/db";
import {
  classAssignments,
  teacherAssignments,
  teachers,
} from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";

export type MarksActor = {
  id: string;
  role: UserRole;
  isGuest?: boolean;
};

export type MarksClassSectionPair = {
  classId: string;
  sectionId: string;
};

export type MarksSubjectSectionPair = {
  classId: string;
  subjectId: string;
  sectionId: string;
};

export type MarksActorScope =
  | {
      kind: "school";
      role: UserRole;
    }
  | {
      kind: "restricted";
      role: UserRole;
      classSections: MarksClassSectionPair[];
      subjectSections: MarksSubjectSectionPair[];
    };

type MarksQueryExecutor = Pick<typeof db, "select">;

export function isSchoolWideMarksRole(role: UserRole): boolean {
  return role === "admin" || role === "super_admin";
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

export async function resolveMarksActorScope(
  executor: MarksQueryExecutor,
  schoolId: string,
  actor: MarksActor,
): Promise<MarksActorScope> {
  if (isSchoolWideMarksRole(actor.role)) {
    return { kind: "school", role: actor.role };
  }

  if (
    (actor.role !== "class_teacher" && actor.role !== "teacher") ||
    !z.uuid().safeParse(actor.id).success
  ) {
    return {
      kind: "restricted",
      role: actor.role,
      classSections: [],
      subjectSections: [],
    };
  }

  const [teacher] = await executor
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
    return {
      kind: "restricted",
      role: actor.role,
      classSections: [],
      subjectSections: [],
    };
  }

  const classRows = await executor
    .select({
      classId: classAssignments.classId,
      sectionId: classAssignments.sectionId,
    })
    .from(classAssignments)
    .where(
      and(
        eq(classAssignments.schoolId, schoolId),
        eq(classAssignments.teacherId, teacher.id),
      ),
    );

  const subjectRows = await executor
    .select({
      classId: teacherAssignments.classId,
      subjectId: teacherAssignments.subjectId,
      sectionId: teacherAssignments.sectionId,
    })
    .from(teacherAssignments)
    .where(
      and(
        eq(teacherAssignments.schoolId, schoolId),
        eq(teacherAssignments.teacherId, teacher.id),
      ),
    );

  return {
    kind: "restricted",
    role: actor.role,
    classSections: classRows,
    subjectSections: subjectRows,
  };
}

export function canAccessMarksSchedule(
  scope: MarksActorScope,
  schedule: { classId: string; subjectId: string },
): boolean {
  if (scope.kind === "school") {
    return true;
  }

  if (scope.role === "class_teacher") {
    return (
      scope.classSections.some(
        (assignment) => assignment.classId === schedule.classId,
      ) ||
      scope.subjectSections.some(
        (assignment) =>
          assignment.classId === schedule.classId &&
          assignment.subjectId === schedule.subjectId,
      )
    );
  }

  return scope.subjectSections.some(
    (assignment) =>
      assignment.classId === schedule.classId &&
      assignment.subjectId === schedule.subjectId,
  );
}

export function getAllowedMarksScheduleClassIds(
  scope: MarksActorScope,
): string[] | null {
  if (scope.kind === "school") {
    return null;
  }

  if (scope.role === "class_teacher") {
    return unique([
      ...scope.classSections.map((assignment) => assignment.classId),
      ...scope.subjectSections.map((assignment) => assignment.classId),
    ]);
  }

  return unique(
    scope.subjectSections.map((assignment) => assignment.classId),
  );
}

export function getAllowedMarksSectionIds(
  scope: MarksActorScope,
  schedule: { classId: string; subjectId: string },
): string[] | null {
  if (scope.kind === "school") {
    return null;
  }

  const sectionIds: string[] = [];

  if (scope.role === "class_teacher") {
    for (const assignment of scope.classSections) {
      if (assignment.classId === schedule.classId) {
        sectionIds.push(assignment.sectionId);
      }
    }
  }

  for (const assignment of scope.subjectSections) {
    if (
      assignment.classId === schedule.classId &&
      assignment.subjectId === schedule.subjectId
    ) {
      sectionIds.push(assignment.sectionId);
    }
  }

  return unique(sectionIds);
}
