import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";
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

function selectTeacherRows(schoolId: string) {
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
    .innerJoin(
      users,
      and(eq(teachers.userId, users.id), eq(users.schoolId, schoolId)),
    );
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

export async function getTeachersWithDetails(
  schoolId: string,
): Promise<TeacherWithDetails[]> {
  const [teacherRows, classRows, subjectRows] = await Promise.all([
    selectTeacherRows(schoolId)
      .where(eq(teachers.schoolId, schoolId))
      .orderBy(asc(users.name)),
    db
      .select({ teacherId: classAssignments.teacherId })
      .from(classAssignments)
      .where(eq(classAssignments.schoolId, schoolId)),
    db
      .select({
        teacherId: teacherAssignments.teacherId,
        id: subjects.id,
        name: subjects.name,
        code: subjects.code,
      })
      .from(teacherAssignments)
      .innerJoin(
        subjects,
        and(
          eq(teacherAssignments.subjectId, subjects.id),
          eq(subjects.schoolId, schoolId),
        ),
      )
      .where(eq(teacherAssignments.schoolId, schoolId)),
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
  schoolId: string,
  id: string,
): Promise<TeacherWithDetails | null> {
  const parsed = z.uuid().safeParse(id);

  if (!parsed.success) {
    return null;
  }

  const [teacher] = await selectTeacherRows(schoolId)
    .where(
      and(
        eq(teachers.id, parsed.data),
        eq(teachers.schoolId, schoolId),
      ),
    )
    .limit(1);

  if (!teacher) {
    return null;
  }

  const [classRows, subjectRows] = await Promise.all([
    db
      .select({ id: classAssignments.id })
      .from(classAssignments)
      .where(
        and(
          eq(classAssignments.teacherId, teacher.id),
          eq(classAssignments.schoolId, schoolId),
        ),
      ),
    db
      .select({
        id: subjects.id,
        name: subjects.name,
        code: subjects.code,
      })
      .from(teacherAssignments)
      .innerJoin(
        subjects,
        and(
          eq(teacherAssignments.subjectId, subjects.id),
          eq(subjects.schoolId, schoolId),
        ),
      )
      .where(
        and(
          eq(teacherAssignments.teacherId, teacher.id),
          eq(teacherAssignments.schoolId, schoolId),
        ),
      ),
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
  schoolId: string,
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
      .innerJoin(
        classes,
        and(
          eq(classAssignments.classId, classes.id),
          eq(classes.schoolId, schoolId),
        ),
      )
      .innerJoin(
        academicSessions,
        and(
          eq(classes.academicSessionId, academicSessions.id),
          eq(academicSessions.schoolId, schoolId),
        ),
      )
      .innerJoin(
        sections,
        and(
          eq(classAssignments.sectionId, sections.id),
          eq(sections.schoolId, schoolId),
        ),
      )
      .where(
        and(
          eq(classAssignments.teacherId, parsed.data),
          eq(classAssignments.schoolId, schoolId),
        ),
      )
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
      .innerJoin(
        subjects,
        and(
          eq(teacherAssignments.subjectId, subjects.id),
          eq(subjects.schoolId, schoolId),
        ),
      )
      .innerJoin(
        classes,
        and(
          eq(teacherAssignments.classId, classes.id),
          eq(classes.schoolId, schoolId),
        ),
      )
      .innerJoin(
        academicSessions,
        and(
          eq(classes.academicSessionId, academicSessions.id),
          eq(academicSessions.schoolId, schoolId),
        ),
      )
      .innerJoin(
        sections,
        and(
          eq(teacherAssignments.sectionId, sections.id),
          eq(sections.schoolId, schoolId),
        ),
      )
      .where(
        and(
          eq(teacherAssignments.teacherId, parsed.data),
          eq(teacherAssignments.schoolId, schoolId),
        ),
      )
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
