import "server-only";

import { and, asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  classes,
  parents,
  sections,
  studentParents,
  students,
  users,
} from "@/lib/db/schema";

export type ParentChildSummary = {
  id: string;
  name: string;
  admissionNumber: string;
  relationship: "father" | "mother" | "guardian" | "other";
  isPrimary: boolean;
};

export type ParentWithDetails = {
  id: string;
  userId: string;
  name: string;
  username: string | null;
  email: string;
  userIsActive: boolean;
  phone: string | null;
  occupation: string | null;
  address: string | null;
  createdAt: string;
  updatedAt: string;
  children: ParentChildSummary[];
};

export type UnlinkedStudentOption = {
  id: string;
  name: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
};

export async function getUnlinkedStudentsForParentLink(
  schoolId: string,
): Promise<UnlinkedStudentOption[]> {
  const parsedSchoolId = z.uuid().safeParse(schoolId);

  if (!parsedSchoolId.success) {
    return [];
  }

  return db
    .select({
      id: students.id,
      name: users.name,
      admissionNumber: students.admissionNumber,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(students)
    .innerJoin(
      users,
      and(eq(students.userId, users.id), eq(users.schoolId, schoolId)),
    )
    .leftJoin(
      classes,
      and(eq(students.classId, classes.id), eq(classes.schoolId, schoolId)),
    )
    .leftJoin(
      sections,
      and(
        eq(students.sectionId, sections.id),
        eq(sections.schoolId, schoolId),
      ),
    )
    .leftJoin(
      studentParents,
      and(
        eq(studentParents.studentId, students.id),
        eq(studentParents.schoolId, schoolId),
      ),
    )
    .where(and(eq(students.schoolId, schoolId), isNull(studentParents.parentId)))
    .orderBy(asc(users.name));
}

export async function getParentsWithDetails(
  schoolId: string,
): Promise<ParentWithDetails[]> {
  const parsedSchoolId = z.uuid().safeParse(schoolId);

  if (!parsedSchoolId.success) {
    return [];
  }

  const parentRows = await db
    .select({
      id: parents.id,
      userId: parents.userId,
      name: users.name,
      username: users.username,
      email: users.email,
      userIsActive: users.isActive,
      phone: parents.phone,
      occupation: parents.occupation,
      address: parents.address,
      createdAt: parents.createdAt,
      updatedAt: parents.updatedAt,
    })
    .from(parents)
    .innerJoin(
      users,
      and(eq(parents.userId, users.id), eq(users.schoolId, schoolId)),
    )
    .where(eq(parents.schoolId, schoolId))
    .orderBy(asc(users.name));

  if (parentRows.length === 0) {
    return [];
  }

  const childRows = await db
    .select({
      parentId: studentParents.parentId,
      id: students.id,
      name: users.name,
      admissionNumber: students.admissionNumber,
      relationship: studentParents.relationship,
      isPrimary: studentParents.isPrimary,
    })
    .from(studentParents)
    .innerJoin(
      students,
      and(
        eq(studentParents.studentId, students.id),
        eq(students.schoolId, schoolId),
      ),
    )
    .innerJoin(
      users,
      and(eq(students.userId, users.id), eq(users.schoolId, schoolId)),
    )
    .where(eq(studentParents.schoolId, schoolId))
    .orderBy(asc(users.name));

  const childrenByParent = new Map<string, ParentChildSummary[]>();

  for (const child of childRows) {
    const list = childrenByParent.get(child.parentId) ?? [];
    list.push({
      id: child.id,
      name: child.name,
      admissionNumber: child.admissionNumber,
      relationship: child.relationship,
      isPrimary: child.isPrimary,
    });
    childrenByParent.set(child.parentId, list);
  }

  return parentRows.map((parent) => ({
    id: parent.id,
    userId: parent.userId,
    name: parent.name,
    username: parent.username,
    email: parent.email,
    userIsActive: parent.userIsActive,
    phone: parent.phone,
    occupation: parent.occupation,
    address: parent.address,
    createdAt: parent.createdAt.toISOString(),
    updatedAt: parent.updatedAt.toISOString(),
    children: childrenByParent.get(parent.id) ?? [],
  }));
}
