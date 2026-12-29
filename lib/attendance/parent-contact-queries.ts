import "server-only";

import { and, asc, desc, eq, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  attendanceParentContacts,
  classAssignments,
  classes,
  parents,
  sections,
  studentParents,
  students,
  teachers,
  users,
} from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";
import type { ParentContactMethod } from "@/lib/attendance/validation";

const studentUsers = alias(users, "parent_contact_student_users");
const parentUsers = alias(users, "parent_contact_parent_users");
const historyParentUsers = alias(users, "parent_contact_history_parent_users");
const historyRecordedByUsers = alias(
  users,
  "parent_contact_history_recorded_by_users",
);

const PARENT_CONTACT_ROLES: readonly UserRole[] = [
  "class_teacher",
  "admin",
  "super_admin",
];

export type ParentContactStudent = {
  id: string;
  name: string;
  admissionNumber: string;
  classId: string | null;
  sectionId: string | null;
  className: string | null;
  sectionName: string | null;
  parentId: string | null;
  parentName: string | null;
  parentPhone: string | null;
  relationship: "father" | "mother" | "guardian" | "other" | null;
};

export type ParentContactHistoryRecord = {
  id: string;
  studentId: string;
  parentId: string | null;
  alertId: string | null;
  method: ParentContactMethod;
  contactedAt: string;
  note: string;
  recordedById: string | null;
  recordedByName: string | null;
  parentName: string | null;
  parentPhone: string | null;
  createdAt: string;
};

export type ParentContactStudentDetail = ParentContactStudent & {
  history: ParentContactHistoryRecord[];
};

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

function canViewParentContactForRole(role: UserRole): boolean {
  return PARENT_CONTACT_ROLES.includes(role);
}

function buildScopedStudentSelection(schoolId: string) {
  return db
    .select({
      id: students.id,
      name: studentUsers.name,
      admissionNumber: students.admissionNumber,
      classId: students.classId,
      sectionId: students.sectionId,
      className: classes.name,
      sectionName: sections.name,
      parentId: parents.id,
      parentName: parentUsers.name,
      parentPhone: parents.phone,
      relationship: studentParents.relationship,
    })
    .from(students)
    .innerJoin(
      studentUsers,
      and(
        eq(students.userId, studentUsers.id),
        eq(studentUsers.schoolId, schoolId),
      ),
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
    .leftJoin(
      parents,
      and(
        eq(studentParents.parentId, parents.id),
        eq(parents.schoolId, schoolId),
      ),
    )
    .leftJoin(
      parentUsers,
      and(
        eq(parents.userId, parentUsers.id),
        eq(parentUsers.schoolId, schoolId),
      ),
    )
    .leftJoin(
      classAssignments,
      and(
        eq(classAssignments.classId, students.classId),
        eq(classAssignments.sectionId, students.sectionId),
        eq(classAssignments.schoolId, schoolId),
      ),
    )
    .leftJoin(
      teachers,
      and(
        eq(classAssignments.teacherId, teachers.id),
        eq(teachers.schoolId, schoolId),
      ),
    );
}

function buildStudentScopeConditions(
  schoolId: string,
  user: { id: string; role: UserRole },
): SQL[] {
  const conditions: SQL[] = [
    eq(students.schoolId, schoolId),
    eq(students.status, "active"),
  ];

  if (user.role === "class_teacher") {
    conditions.push(eq(teachers.userId, user.id));
  }

  return conditions;
}

export async function getParentContactStudents(
  schoolId: string,
  user: { id: string; role: UserRole },
): Promise<ParentContactStudent[]> {
  if (
    !isUuid(schoolId) ||
    !canViewParentContactForRole(user.role) ||
    (user.role === "class_teacher" && !isUuid(user.id))
  ) {
    return [];
  }

  const rows = await buildScopedStudentSelection(schoolId)
    .where(and(...buildStudentScopeConditions(schoolId, user)))
    .orderBy(asc(studentUsers.name))
    .limit(200);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    admissionNumber: row.admissionNumber,
    classId: row.classId,
    sectionId: row.sectionId,
    className: row.className,
    sectionName: row.sectionName,
    parentId: row.parentId,
    parentName: row.parentName,
    parentPhone: row.parentPhone,
    relationship: row.relationship,
  }));
}

export async function getParentContactStudentDetail(
  schoolId: string,
  user: { id: string; role: UserRole },
  studentId: string,
): Promise<ParentContactStudentDetail | null> {
  if (
    !isUuid(schoolId) ||
    !isUuid(studentId) ||
    !canViewParentContactForRole(user.role) ||
    (user.role === "class_teacher" && !isUuid(user.id))
  ) {
    return null;
  }

  const [student] = await buildScopedStudentSelection(schoolId)
    .where(
      and(
        ...buildStudentScopeConditions(schoolId, user),
        eq(students.id, studentId),
      ),
    )
    .limit(1);

  if (!student) {
    return null;
  }

  const historyRows = await db
    .select({
      id: attendanceParentContacts.id,
      studentId: attendanceParentContacts.studentId,
      parentId: attendanceParentContacts.parentId,
      alertId: attendanceParentContacts.alertId,
      method: attendanceParentContacts.method,
      contactedAt: attendanceParentContacts.contactedAt,
      note: attendanceParentContacts.note,
      recordedById: attendanceParentContacts.recordedById,
      createdAt: attendanceParentContacts.createdAt,
      parentName: historyParentUsers.name,
      parentPhone: parents.phone,
      recordedByName: historyRecordedByUsers.name,
    })
    .from(attendanceParentContacts)
    .leftJoin(
      parents,
      and(
        eq(attendanceParentContacts.parentId, parents.id),
        eq(parents.schoolId, schoolId),
      ),
    )
    .leftJoin(
      historyParentUsers,
      and(
        eq(parents.userId, historyParentUsers.id),
        eq(historyParentUsers.schoolId, schoolId),
      ),
    )
    .leftJoin(
      historyRecordedByUsers,
      and(
        eq(attendanceParentContacts.recordedById, historyRecordedByUsers.id),
        eq(historyRecordedByUsers.schoolId, schoolId),
      ),
    )
    .where(
      and(
        eq(attendanceParentContacts.schoolId, schoolId),
        eq(attendanceParentContacts.studentId, studentId),
      ),
    )
    .orderBy(
      desc(attendanceParentContacts.contactedAt),
      desc(attendanceParentContacts.createdAt),
    )
    .limit(100);

  return {
    id: student.id,
    name: student.name,
    admissionNumber: student.admissionNumber,
    classId: student.classId,
    sectionId: student.sectionId,
    className: student.className,
    sectionName: student.sectionName,
    parentId: student.parentId,
    parentName: student.parentName,
    parentPhone: student.parentPhone,
    relationship: student.relationship,
    history: historyRows.map((row) => ({
      id: row.id,
      studentId: row.studentId,
      parentId: row.parentId,
      alertId: row.alertId,
      method: row.method,
      contactedAt: row.contactedAt.toISOString(),
      note: row.note,
      recordedById: row.recordedById,
      recordedByName: row.recordedByName,
      parentName: row.parentName,
      parentPhone: row.parentPhone,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}
