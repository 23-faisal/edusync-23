import "server-only";

import { and, asc, count, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  academicSessions,
  classAssignments,
  classes,
  classRoutines,
  sections,
  students,
  subjects,
  teacherAssignments,
  teachers,
  users,
} from "@/lib/db/schema";

function selectStudentRows() {
  return db
    .select({
      id: students.id,
      userId: students.userId,
      name: users.name,
      email: users.email,
      userIsActive: users.isActive,
      admissionNumber: students.admissionNumber,
      classId: students.classId,
      sectionId: students.sectionId,
      className: classes.name,
      sectionName: sections.name,
      academicSessionName: academicSessions.name,
      dateOfBirth: students.dateOfBirth,
      admissionDate: students.admissionDate,
      phone: students.phone,
      address: students.address,
      status: students.status,
      createdAt: students.createdAt,
      updatedAt: students.updatedAt,
    })
    .from(students)
    .innerJoin(users, eq(students.userId, users.id))
    .leftJoin(classes, eq(students.classId, classes.id))
    .leftJoin(sections, eq(students.sectionId, sections.id))
    .leftJoin(
      academicSessions,
      eq(classes.academicSessionId, academicSessions.id),
    );
}

export type StudentWithDetails = Awaited<
  ReturnType<typeof getStudentsWithDetails>
>[number];

export async function getStudentsWithDetails(): Promise<
  Array<{
    id: string;
    userId: string;
    name: string;
    email: string;
    userIsActive: boolean;
    admissionNumber: string;
    classId: string | null;
    sectionId: string | null;
    className: string | null;
    sectionName: string | null;
    academicSessionName: string | null;
    dateOfBirth: string | null;
    admissionDate: string;
    phone: string | null;
    address: string | null;
    status: "active" | "inactive" | "graduated" | "transferred";
    createdAt: Date;
    updatedAt: Date;
  }>
> {
  return selectStudentRows().orderBy(asc(users.name));
}

export async function getStudentById(id: string) {
  const parsed = z.uuid().safeParse(id);

  if (!parsed.success) {
    return null;
  }

  const [student] = await selectStudentRows()
    .where(eq(students.id, parsed.data))
    .limit(1);

  return student ?? null;
}

export type StudentAcademicSummary = {
  classTeacher: { name: string; email: string } | null;
  subjects: Array<{ id: string; name: string; code: string }>;
  lessonCount: number;
};

export async function getStudentAcademicSummary(
  classId: string | null,
  sectionId: string | null,
): Promise<StudentAcademicSummary> {
  const emptySummary: StudentAcademicSummary = {
    classTeacher: null,
    subjects: [],
    lessonCount: 0,
  };

  if (!classId) {
    return emptySummary;
  }

  const classTeacherCondition = sectionId
    ? and(
        eq(classAssignments.classId, classId),
        eq(classAssignments.sectionId, sectionId),
      )
    : eq(classAssignments.classId, classId);

  const subjectCondition = sectionId
    ? and(
        eq(teacherAssignments.classId, classId),
        eq(teacherAssignments.sectionId, sectionId),
      )
    : eq(teacherAssignments.classId, classId);

  const lessonCondition = sectionId
    ? and(
        eq(classRoutines.classId, classId),
        eq(classRoutines.sectionId, sectionId),
      )
    : eq(classRoutines.classId, classId);

  const [classTeacherRows, subjectRows, lessonCountRows] = await Promise.all([
    db
      .select({ name: users.name, email: users.email })
      .from(classAssignments)
      .innerJoin(teachers, eq(classAssignments.teacherId, teachers.id))
      .innerJoin(users, eq(teachers.userId, users.id))
      .where(classTeacherCondition)
      .limit(1),
    db
      .select({
        id: subjects.id,
        name: subjects.name,
        code: subjects.code,
      })
      .from(teacherAssignments)
      .innerJoin(subjects, eq(teacherAssignments.subjectId, subjects.id))
      .where(subjectCondition)
      .groupBy(subjects.id, subjects.name, subjects.code)
      .orderBy(asc(subjects.name)),
    db
      .select({ value: count() })
      .from(classRoutines)
      .where(lessonCondition),
  ]);

  return {
    classTeacher: classTeacherRows[0] ?? null,
    subjects: subjectRows,
    lessonCount: Number(lessonCountRows[0]?.value ?? 0),
  };
}

export type StudentClassOption = {
  id: string;
  name: string;
  academicSessionName: string;
};

export async function getStudentClassOptions(): Promise<
  StudentClassOption[]
> {
  return db
    .select({
      id: classes.id,
      name: classes.name,
      academicSessionName: academicSessions.name,
    })
    .from(classes)
    .innerJoin(
      academicSessions,
      eq(classes.academicSessionId, academicSessions.id),
    )
    .orderBy(
      desc(academicSessions.isActive),
      desc(academicSessions.startDate),
      asc(classes.name),
    );
}

export type StudentSectionOption = {
  id: string;
  classId: string;
  name: string;
  className: string;
  academicSessionName: string;
};

export async function getStudentSectionOptions(): Promise<
  StudentSectionOption[]
> {
  return db
    .select({
      id: sections.id,
      classId: sections.classId,
      name: sections.name,
      className: classes.name,
      academicSessionName: academicSessions.name,
    })
    .from(sections)
    .innerJoin(classes, eq(sections.classId, classes.id))
    .innerJoin(
      academicSessions,
      eq(classes.academicSessionId, academicSessions.id),
    )
    .orderBy(
      desc(academicSessions.isActive),
      desc(academicSessions.startDate),
      asc(classes.name),
      asc(sections.name),
    );
}
