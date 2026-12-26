import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  academicSessions,
  classAssignments,
  classes,
  classRoutines,
  sections,
  subjects,
  teacherAssignments,
  teachers,
  users,
} from "@/lib/db/schema";

export type AcademicSessionRow = typeof academicSessions.$inferSelect;

export async function getAcademicSessions(
  schoolId: string,
): Promise<AcademicSessionRow[]> {
  return db
    .select()
    .from(academicSessions)
    .where(eq(academicSessions.schoolId, schoolId))
    .orderBy(
      desc(academicSessions.isActive),
      desc(academicSessions.startDate),
      asc(academicSessions.name),
    );
}

export async function getAcademicSessionById(
  schoolId: string,
  id: string,
) {
  const parsed = z.uuid().safeParse(id);

  if (!parsed.success) {
    return null;
  }

  const [session] = await db
    .select()
    .from(academicSessions)
    .where(
      and(
        eq(academicSessions.id, parsed.data),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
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

export async function getClassesWithDetails(
  schoolId: string,
): Promise<ClassWithDetails[]> {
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
    .innerJoin(
      academicSessions,
      and(
        eq(classes.academicSessionId, academicSessions.id),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
    .where(eq(classes.schoolId, schoolId))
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
    .from(sections)
    .where(eq(sections.schoolId, schoolId));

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

export async function getSectionsWithDetails(
  schoolId: string,
): Promise<SectionWithDetails[]> {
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
    .innerJoin(
      classes,
      and(
        eq(sections.classId, classes.id),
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
    .where(eq(sections.schoolId, schoolId))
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

export async function getSubjectsWithDetails(
  schoolId: string,
): Promise<SubjectWithDetails[]> {
  const subjectRows = await db
    .select()
    .from(subjects)
    .where(eq(subjects.schoolId, schoolId))
    .orderBy(asc(subjects.name));

  const assignmentRows = await db
    .select({ subjectId: teacherAssignments.subjectId })
    .from(teacherAssignments)
    .where(eq(teacherAssignments.schoolId, schoolId));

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

export type TeacherOption = {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  status: string;
};

export async function getTeacherOptions(
  schoolId: string,
): Promise<TeacherOption[]> {
  return db
    .select({
      id: teachers.id,
      name: users.name,
      email: users.email,
      employeeId: teachers.employeeId,
      status: teachers.status,
    })
    .from(teachers)
    .innerJoin(
      users,
      and(
        eq(teachers.userId, users.id),
        eq(users.schoolId, schoolId),
      ),
    )
    .where(eq(teachers.schoolId, schoolId))
    .orderBy(asc(users.name));
}

export type ClassAssignmentWithDetails = {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  classId: string;
  className: string;
  academicSessionName: string;
  sectionId: string;
  sectionName: string;
};

export async function getClassAssignmentsWithDetails(
  schoolId: string,
): Promise<ClassAssignmentWithDetails[]> {
  return db
    .select({
      id: classAssignments.id,
      teacherId: classAssignments.teacherId,
      teacherName: users.name,
      teacherEmail: users.email,
      classId: classAssignments.classId,
      className: classes.name,
      academicSessionName: academicSessions.name,
      sectionId: classAssignments.sectionId,
      sectionName: sections.name,
    })
    .from(classAssignments)
    .innerJoin(
      teachers,
      and(
        eq(classAssignments.teacherId, teachers.id),
        eq(teachers.schoolId, schoolId),
      ),
    )
    .innerJoin(
      users,
      and(eq(teachers.userId, users.id), eq(users.schoolId, schoolId)),
    )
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
    .where(eq(classAssignments.schoolId, schoolId))
    .orderBy(
      desc(academicSessions.isActive),
      desc(academicSessions.startDate),
      asc(classes.name),
      asc(sections.name),
    );
}

export type TeacherAssignmentWithDetails = {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  classId: string;
  className: string;
  academicSessionName: string;
  sectionId: string;
  sectionName: string;
};

export async function getTeacherAssignmentsWithDetails(
  schoolId: string,
): Promise<TeacherAssignmentWithDetails[]> {
  return db
    .select({
      id: teacherAssignments.id,
      teacherId: teacherAssignments.teacherId,
      teacherName: users.name,
      teacherEmail: users.email,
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
      teachers,
      and(
        eq(teacherAssignments.teacherId, teachers.id),
        eq(teachers.schoolId, schoolId),
      ),
    )
    .innerJoin(
      users,
      and(eq(teachers.userId, users.id), eq(users.schoolId, schoolId)),
    )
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
    .where(eq(teacherAssignments.schoolId, schoolId))
    .orderBy(
      desc(academicSessions.isActive),
      desc(academicSessions.startDate),
      asc(classes.name),
      asc(sections.name),
      asc(subjects.name),
    );
}

export type RoutineEntryWithDetails = {
  id: string;
  classId: string;
  className: string;
  academicSessionName: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  teacherId: string | null;
  teacherName: string | null;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room: string | null;
};

export async function getRoutineEntriesWithDetails(
  schoolId: string,
): Promise<RoutineEntryWithDetails[]> {
  return db
    .select({
      id: classRoutines.id,
      classId: classRoutines.classId,
      className: classes.name,
      academicSessionName: academicSessions.name,
      sectionId: classRoutines.sectionId,
      sectionName: sections.name,
      subjectId: classRoutines.subjectId,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      teacherId: classRoutines.teacherId,
      teacherName: users.name,
      dayOfWeek: classRoutines.dayOfWeek,
      startTime: classRoutines.startTime,
      endTime: classRoutines.endTime,
      room: classRoutines.room,
    })
    .from(classRoutines)
    .innerJoin(
      classes,
      and(
        eq(classRoutines.classId, classes.id),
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
        eq(classRoutines.sectionId, sections.id),
        eq(sections.schoolId, schoolId),
      ),
    )
    .innerJoin(
      subjects,
      and(
        eq(classRoutines.subjectId, subjects.id),
        eq(subjects.schoolId, schoolId),
      ),
    )
    .leftJoin(
      teachers,
      and(
        eq(classRoutines.teacherId, teachers.id),
        eq(teachers.schoolId, schoolId),
      ),
    )
    .leftJoin(
      users,
      and(eq(teachers.userId, users.id), eq(users.schoolId, schoolId)),
    )
    .where(eq(classRoutines.schoolId, schoolId))
    .orderBy(
      desc(academicSessions.isActive),
      asc(classes.name),
      asc(sections.name),
      asc(classRoutines.dayOfWeek),
      asc(classRoutines.startTime),
    );
}
