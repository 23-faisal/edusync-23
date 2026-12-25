import "server-only";

import { asc, desc, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  academicSessions,
  classes,
  sections,
  subjects,
  teacherAssignments,
} from "@/lib/db/schema";

export type AcademicSessionRow = typeof academicSessions.$inferSelect;

export async function getAcademicSessions(): Promise<AcademicSessionRow[]> {
  return db
    .select()
    .from(academicSessions)
    .orderBy(desc(academicSessions.isActive), desc(academicSessions.startDate), asc(academicSessions.name));
}

export async function getAcademicSessionById(id: string) {
  const [session] = await db
    .select()
    .from(academicSessions)
    .where(eq(academicSessions.id, id))
    .limit(1);

  return session ?? null;
}

export type ClassWithDetails = {
  id: string;
  name: string;
  isActive: boolean;
  academicSessionId: string;
  academicSessionName: string;
  sessionIsActive: boolean;
  sessionStartDate: string;
  sessionEndDate: string;
  sectionCount: number;
  totalCapacity: number;
};

export async function getClassesWithDetails(): Promise<ClassWithDetails[]> {
  const classRows = await db
    .select({
      id: classes.id,
      name: classes.name,
      isActive: classes.isActive,
      academicSessionId: classes.academicSessionId,
      academicSessionName: academicSessions.name,
      sessionIsActive: academicSessions.isActive,
      sessionStartDate: academicSessions.startDate,
      sessionEndDate: academicSessions.endDate,
    })
    .from(classes)
    .innerJoin(academicSessions, eq(classes.academicSessionId, academicSessions.id))
    .orderBy(
      desc(academicSessions.isActive),
      desc(academicSessions.startDate),
      asc(classes.name),
    );

  const sectionRows = await db
    .select({
      classId: sections.classId,
      capacity: sections.capacity,
    })
    .from(sections);

  const sectionStats = new Map<string, { count: number; capacity: number }>();

  for (const section of sectionRows) {
    const current = sectionStats.get(section.classId) ?? {
      count: 0,
      capacity: 0,
    };
    current.count += 1;
    current.capacity += section.capacity ?? 0;
    sectionStats.set(section.classId, current);
  }

  return classRows.map((row) => ({
    ...row,
    sectionCount: sectionStats.get(row.id)?.count ?? 0,
    totalCapacity: sectionStats.get(row.id)?.capacity ?? 0,
  }));
}

export type SectionWithDetails = {
  id: string;
  name: string;
  capacity: number | null;
  classId: string;
  className: string;
  classIsActive: boolean;
  academicSessionId: string;
  academicSessionName: string;
};

export async function getSectionsWithDetails(): Promise<SectionWithDetails[]> {
  return db
    .select({
      id: sections.id,
      name: sections.name,
      capacity: sections.capacity,
      classId: sections.classId,
      className: classes.name,
      classIsActive: classes.isActive,
      academicSessionId: classes.academicSessionId,
      academicSessionName: academicSessions.name,
    })
    .from(sections)
    .innerJoin(classes, eq(sections.classId, classes.id))
    .innerJoin(academicSessions, eq(classes.academicSessionId, academicSessions.id))
    .orderBy(
      desc(academicSessions.isActive),
      desc(academicSessions.startDate),
      asc(classes.name),
      asc(sections.name),
    );
}

export type SubjectWithDetails = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  assignmentCount: number;
};

export async function getSubjectsWithDetails(): Promise<SubjectWithDetails[]> {
  const subjectRows = await db
    .select()
    .from(subjects)
    .orderBy(asc(subjects.name));

  const assignmentRows = await db
    .select({ subjectId: teacherAssignments.subjectId })
    .from(teacherAssignments);

  const assignmentCounts = new Map<string, number>();

  for (const row of assignmentRows) {
    assignmentCounts.set(
      row.subjectId,
      (assignmentCounts.get(row.subjectId) ?? 0) + 1,
    );
  }

  return subjectRows.map((subject) => ({
    id: subject.id,
    name: subject.name,
    code: subject.code,
    description: subject.description,
    isActive: subject.isActive,
    assignmentCount: assignmentCounts.get(subject.id) ?? 0,
  }));
}
