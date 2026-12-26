import "server-only";

import { and, count, eq, inArray } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  academicSessions,
  classes,
  parents,
  sections,
  students,
  subjects,
  teachers,
  users,
} from "@/lib/db/schema";

export type AdminDashboardSummary = {
  activeSessionName: string | null;
  totalStudents: number;
  activeStudents: number;
  totalTeachers: number;
  activeTeachers: number;
  totalParents: number;
  totalStaff: number;
  activeStaff: number;
  totalClasses: number;
  totalSections: number;
  totalSubjects: number;
};

function countValue(rows: Array<{ value: number | string | null }> | undefined) {
  return Number(rows?.[0]?.value ?? 0);
}

export async function getAdminDashboardSummary(
  schoolId: string,
): Promise<AdminDashboardSummary> {
  const [
    activeSessionRows,
    totalStudentRows,
    activeStudentRows,
    totalTeacherRows,
    activeTeacherRows,
    totalParentRows,
    totalStaffRows,
    activeStaffRows,
    totalClassRows,
    totalSectionRows,
    totalSubjectRows,
  ] = await Promise.all([
    db
      .select({ name: academicSessions.name })
      .from(academicSessions)
      .where(
        and(
          eq(academicSessions.schoolId, schoolId),
          eq(academicSessions.isActive, true),
        ),
      )
      .limit(1),
    db
      .select({ value: count() })
      .from(students)
      .where(eq(students.schoolId, schoolId)),
    db
      .select({ value: count() })
      .from(students)
      .where(
        and(
          eq(students.schoolId, schoolId),
          eq(students.status, "active"),
        ),
      ),
    db
      .select({ value: count() })
      .from(teachers)
      .where(eq(teachers.schoolId, schoolId)),
    db
      .select({ value: count() })
      .from(teachers)
      .where(
        and(
          eq(teachers.schoolId, schoolId),
          eq(teachers.status, "active"),
        ),
      ),
    db
      .select({ value: count() })
      .from(parents)
      .where(eq(parents.schoolId, schoolId)),
    db
      .select({ value: count() })
      .from(users)
      .where(
        and(
          eq(users.schoolId, schoolId),
          inArray(users.role, [
            "admin",
            "accounts",
            "class_teacher",
            "teacher",
          ]),
        ),
      ),
    db
      .select({ value: count() })
      .from(users)
      .where(
        and(
          eq(users.schoolId, schoolId),
          inArray(users.role, [
            "admin",
            "accounts",
            "class_teacher",
            "teacher",
          ]),
          eq(users.isActive, true),
        ),
      ),
    db
      .select({ value: count() })
      .from(classes)
      .where(eq(classes.schoolId, schoolId)),
    db
      .select({ value: count() })
      .from(sections)
      .where(eq(sections.schoolId, schoolId)),
    db
      .select({ value: count() })
      .from(subjects)
      .where(eq(subjects.schoolId, schoolId)),
  ]);

  return {
    activeSessionName: activeSessionRows[0]?.name ?? null,
    totalStudents: countValue(totalStudentRows),
    activeStudents: countValue(activeStudentRows),
    totalTeachers: countValue(totalTeacherRows),
    activeTeachers: countValue(activeTeacherRows),
    totalParents: countValue(totalParentRows),
    totalStaff: countValue(totalStaffRows),
    activeStaff: countValue(activeStaffRows),
    totalClasses: countValue(totalClassRows),
    totalSections: countValue(totalSectionRows),
    totalSubjects: countValue(totalSubjectRows),
  };
}
