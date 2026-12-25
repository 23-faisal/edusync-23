import "server-only";

import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  academicSessions,
  classAssignments,
  classes,
  sections,
  subjects,
  teacherAssignments,
  teachers,
  users,
} from "@/lib/db/schema";
import type { TeacherStatus } from "@/lib/teachers/validation";

function selectTeacherRows() {
  return db
    .select({
      id: teachers.id,
      userId: teachers.userId,
      name: users.name,
      email: users.email,
      userIsActive: users.isActive,
      employeeId: teachers.employeeId,
      phone: teachers.phone,
      address: teachers.address,
      qualification: teachers.qualification,
      joiningDate: teachers.joiningDate,
      status: teachers.status,
      createdAt: teachers.createdAt,
      updatedAt: teachers.updatedAt,
    })
    .from(teachers)
    .innerJoin(users, eq(teachers.userId, users.id));
}

export type TeacherSubjectSummary = {
  id: string;
  name: string;
  code: string;
};

export type TeacherWithDetails = {
  id: string;
  userId: string;
  name: string;
  email: string;
  userIsActive: boolean;
  employeeId: string;
  phone: string | null;
  address: string | null;
  qualification: string | null;
  joiningDate: string | null;
  status: TeacherStatus;
  createdAt: Date;
  updatedAt: Date;
  classAssignmentCount: number;
  subjectAssignmentCount: number;
  subjects: TeacherSubjectSummary[];
};

function dedupeSubjects(
  rows: TeacherSubjectSummary[],
): TeacherSubjectSummary[] {
  const unique = new Map<string, TeacherSubjectSummary>();

  for (const row of rows) {
    unique.set(row.id, row);
  }

  return Array.from(unique.values()).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

export async function getTeachersWithDetails(): Promise<
  TeacherWithDetails[]
> {
  const [teacherRows, classRows, subjectRows] = await Promise.all([
    selectTeacherRows().orderBy(asc(users.name)),
    db
      .select({ teacherId: classAssignments.teacherId })
      .from(classAssignments),
    db
      .select({
        teacherId: teacherAssignments.teacherId,
        id: subjects.id,
        name: subjects.name,
        code: subjects.code,
      })
      .from(teacherAssignments)
      .innerJoin(subjects, eq(teacherAssignments.subjectId, subjects.id)),
  ]);

  const classCounts = new Map<string, number>();
  const subjectCounts = new Map<string, number>();
  const subjectsByTeacher = new Map<string, Map<string, TeacherSubjectSummary>>();

  for (const row of classRows) {
    classCounts.set(row.teacherId, (classCounts.get(row.teacherId) ?? 0) + 1);
  }

  for (const row of subjectRows) {
    subjectCounts.set(
      row.teacherId,
      (subjectCounts.get(row.teacherId) ?? 0) + 1,
    );

    const teacherSubjects =
      subjectsByTeacher.get(row.teacherId) ??
      new Map<string, TeacherSubjectSummary>();
    teacherSubjects.set(row.id, {
      id: row.id,
      name: row.name,
      code: row.code,
    });
    subjectsByTeacher.set(row.teacherId, teacherSubjects);
  }

  return teacherRows.map((teacher) => ({
    ...teacher,
    classAssignmentCount: classCounts.get(teacher.id) ?? 0,
    subjectAssignmentCount: subjectCounts.get(teacher.id) ?? 0,
    subjects: Array.from(subjectsByTeacher.get(teacher.id)?.values() ?? []),
  }));
}

export async function getTeacherById(
  id: string,
): Promise<TeacherWithDetails | null> {
  const parsed = z.uuid().safeParse(id);

  if (!parsed.success) {
    return null;
  }

  const [teacher] = await selectTeacherRows()
    .where(eq(teachers.id, parsed.data))
    .limit(1);

  if (!teacher) {
    return null;
  }

  const [classRows, subjectRows] = await Promise.all([
    db
      .select({ id: classAssignments.id })
      .from(classAssignments)
      .where(eq(classAssignments.teacherId, teacher.id)),
    db
      .select({
        id: subjects.id,
        name: subjects.name,
        code: subjects.code,
      })
      .from(teacherAssignments)
      .innerJoin(subjects, eq(teacherAssignments.subjectId, subjects.id))
      .where(eq(teacherAssignments.teacherId, teacher.id)),
  ]);

  return {
    ...teacher,
    classAssignmentCount: classRows.length,
    subjectAssignmentCount: subjectRows.length,
    subjects: dedupeSubjects(subjectRows),
  };
}

export type TeacherClassAssignment = {
  id: string;
  classId: string;
  className: string;
  academicSessionName: string;
  sectionId: string;
  sectionName: string;
};

export type TeacherSubjectAssignment = {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  classId: string;
  className: string;
  academicSessionName: string;
  sectionId: string;
  sectionName: string;
};

export type TeacherAssignmentsSummary = {
  classAssignments: TeacherClassAssignment[];
  subjectAssignments: TeacherSubjectAssignment[];
};

const EMPTY_TEACHER_ASSIGNMENTS: TeacherAssignmentsSummary = {
  classAssignments: [],
  subjectAssignments: [],
};

export async function getTeacherAssignments(
  teacherId: string,
): Promise<TeacherAssignmentsSummary> {
  const parsed = z.uuid().safeParse(teacherId);

  if (!parsed.success) {
    return {
      classAssignments: [],
      subjectAssignments: [],
    };
  }

  const [classAssignmentRows, subjectAssignmentRows] = await Promise.all([
    db
      .select({
        id: classAssignments.id,
        classId: classAssignments.classId,
        className: classes.name,
        academicSessionName: academicSessions.name,
        sectionId: classAssignments.sectionId,
        sectionName: sections.name,
      })
      .from(classAssignments)
      .innerJoin(classes, eq(classAssignments.classId, classes.id))
      .innerJoin(
        academicSessions,
        eq(classes.academicSessionId, academicSessions.id),
      )
      .innerJoin(sections, eq(classAssignments.sectionId, sections.id))
      .where(eq(classAssignments.teacherId, parsed.data))
      .orderBy(
        desc(academicSessions.isActive),
        desc(academicSessions.startDate),
        asc(classes.name),
        asc(sections.name),
      ),
    db
      .select({
        id: teacherAssignments.id,
        subjectId: teacherAssignments.subjectId,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        classId: teacherAssignments.classId,
        className: classes.name,
        academicSessionName: academicSessions.name,
        sectionId: teacherAssignments.sectionId,
        sectionName: sections.name,
      })
      .from(teacherAssignments)
      .innerJoin(subjects, eq(teacherAssignments.subjectId, subjects.id))
      .innerJoin(classes, eq(teacherAssignments.classId, classes.id))
      .innerJoin(
        academicSessions,
        eq(classes.academicSessionId, academicSessions.id),
      )
      .innerJoin(sections, eq(teacherAssignments.sectionId, sections.id))
      .where(eq(teacherAssignments.teacherId, parsed.data))
      .orderBy(
        desc(academicSessions.isActive),
        desc(academicSessions.startDate),
        asc(classes.name),
        asc(sections.name),
        asc(subjects.name),
      ),
  ]);

  if (classAssignmentRows.length === 0 && subjectAssignmentRows.length === 0) {
    return EMPTY_TEACHER_ASSIGNMENTS;
  }

  return {
    classAssignments: classAssignmentRows,
    subjectAssignments: subjectAssignmentRows,
  };
}
