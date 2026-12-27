import { getTableColumns } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  parentRelationshipEnum,
  parents,
  studentParents,
  studentStatusEnum,
  students,
  teacherAssignments,
  teacherStatusEnum,
  teachers,
} from "@/lib/db/schema";

describe("people schema", () => {
  it("defines people status and relationship enums", () => {
    expect(studentStatusEnum.enumValues).toEqual([
      "active",
      "inactive",
      "graduated",
      "transferred",
    ]);
    expect(teacherStatusEnum.enumValues).toEqual([
      "active",
      "inactive",
      "on_leave",
    ]);
    expect(parentRelationshipEnum.enumValues).toEqual([
      "father",
      "mother",
      "guardian",
      "other",
    ]);
  });

  it("defines profile, relationship, and assignment tables", () => {
    expect(Object.keys(getTableColumns(teachers))).toEqual(
      expect.arrayContaining(["id", "schoolId", "userId", "employeeId", "status"]),
    );
    expect(Object.keys(getTableColumns(students))).toEqual(
      expect.arrayContaining([
        "id",
        "schoolId",
        "userId",
        "admissionNumber",
        "classId",
        "sectionId",
        "status",
      ]),
    );
    expect(Object.keys(getTableColumns(parents))).toEqual(
      expect.arrayContaining(["id", "schoolId", "userId", "phone"]),
    );
    expect(Object.keys(getTableColumns(studentParents))).toEqual(
      expect.arrayContaining([
        "schoolId",
        "studentId",
        "parentId",
        "relationship",
        "isPrimary",
      ]),
    );
    expect(Object.keys(getTableColumns(teacherAssignments))).toEqual(
      expect.arrayContaining([
        "teacherId",
        "subjectId",
        "classId",
        "sectionId",
      ]),
    );
  });

  it("enforces unique profiles and assignments", () => {
    expect(
      getTableConfig(teachers).indexes.map((index) => index.config.name),
    ).toEqual(
      expect.arrayContaining([
        "teachers_user_id_unique",
        "teachers_employee_id_unique",
      ]),
    );
    expect(
      getTableConfig(students).indexes.map((index) => index.config.name),
    ).toContain("students_admission_number_unique");
    expect(
      getTableConfig(studentParents).foreignKeys,
    ).toHaveLength(3);
    const studentLinkUnique = getTableConfig(studentParents).indexes.find(
      (index) => index.config.name === "student_parents_student_unique",
    );
    expect(studentLinkUnique?.config.unique).toBe(true);
    expect(
      studentLinkUnique?.config.columns.map((column) =>
        column && "name" in column ? column.name : undefined,
      ),
    ).toEqual(["school_id", "student_id"]);
    expect(
      getTableConfig(teacherAssignments).indexes.map(
        (index) => index.config.name,
      ),
    ).toContain("teacher_assignments_unique");
  });
});
