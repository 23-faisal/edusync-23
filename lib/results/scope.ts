import { and, eq } from "drizzle-orm";
import { z } from "zod";

import type { db } from "@/lib/db";
import {
  classAssignments,
  teacherAssignments,
  teachers,
} from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";

export type ResultsActor = {
  id: string;
  role: UserRole;
  isGuest?: boolean;
};

export type ResultClassSectionPair = {
  classId: string;
  sectionId: string;
};

export type ResultsActorScope =
  | {
      kind: "school";
      role: UserRole;
    }
  | {
      kind: "restricted";
      role: UserRole;
      classSections: ResultClassSectionPair[];
      subjectSections: ResultClassSectionPair[];
    };

type ResultsQueryExecutor = Pick<typeof db, "select">;

export function isSchoolWideResultsRole(role: UserRole): boolean {
  return role === "admin" || role === "super_admin";
}

function pairKey(pair: ResultClassSectionPair): string {
  return `${pair.classId}:${pair.sectionId}`;
}

function uniquePairs(
  pairs: readonly ResultClassSectionPair[],
): ResultClassSectionPair[] {
  const seen = new Set<string>();
  const result: ResultClassSectionPair[] = [];

  for (const pair of pairs) {
    const key = pairKey(pair);

    if (!seen.has(key)) {
      seen.add(key);
      result.push({ classId: pair.classId, sectionId: pair.sectionId });
    }
  }

  return result;
}

function emptyRestrictedScope(role: UserRole): ResultsActorScope {
  return {
    kind: "restricted",
    role,
    classSections: [],
    subjectSections: [],
  };
}

export async function resolveResultsActorScope(
  executor: ResultsQueryExecutor,
  schoolId: string,
  actor: ResultsActor,
): Promise<ResultsActorScope> {
  if (isSchoolWideResultsRole(actor.role)) {
    return { kind: "school", role: actor.role };
  }

  if (
    (actor.role !== "class_teacher" && actor.role !== "teacher") ||
    !z.uuid().safeParse(actor.id).success
  ) {
    return emptyRestrictedScope(actor.role);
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
    return emptyRestrictedScope(actor.role);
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
    classSections: actor.role === "class_teacher" ? classRows : [],
    subjectSections: subjectRows,
  };
}

export function canViewResultSection(
  scope: ResultsActorScope,
  section: ResultClassSectionPair,
): boolean {
  if (scope.kind === "school") {
    return true;
  }

  return (
    scope.classSections.some(
      (assignment) =>
        assignment.classId === section.classId &&
        assignment.sectionId === section.sectionId,
    ) ||
    scope.subjectSections.some(
      (assignment) =>
        assignment.classId === section.classId &&
        assignment.sectionId === section.sectionId,
    )
  );
}

export function canPublishResultSection(
  scope: ResultsActorScope,
  section: ResultClassSectionPair,
): boolean {
  if (scope.kind === "school") {
    return true;
  }

  if (scope.role !== "class_teacher") {
    return false;
  }

  return scope.classSections.some(
    (assignment) =>
      assignment.classId === section.classId &&
      assignment.sectionId === section.sectionId,
  );
}

export function getViewableResultClassSections(
  scope: ResultsActorScope,
): ResultClassSectionPair[] | null {
  if (scope.kind === "school") {
    return null;
  }

  return uniquePairs([...scope.classSections, ...scope.subjectSections]);
}
