import { getTableColumns } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  academicSessions,
  accounts,
  announcements,
  auditLogs,
  classAssignments,
  classRoutines,
  classes,
  DEFAULT_SCHOOL_CODE,
  DEFAULT_SCHOOL_ID,
  DEFAULT_SCHOOL_NAME,
  DEFAULT_WORKING_DAYS,
  examResults,
  examSchedules,
  exams,
  feeCategories,
  feePayments,
  feeStructures,
  gradeBands,
  gradingScales,
  invoices,
  marks,
  notifications,
  parents,
  schoolHolidays,
  schoolStatusEnum,
  schools,
  sections,
  sessions,
  studentAttendance,
  studentFees,
  studentParents,
  students,
  subjects,
  teacherAssignments,
  teacherAttendance,
  teachers,
  users,
  verificationTokens,
} from "@/lib/db/schema";

const schoolOwnedTables: Array<[string, PgTable]> = [
  ["academic_sessions", academicSessions],
  ["classes", classes],
  ["sections", sections],
  ["subjects", subjects],
  ["teachers", teachers],
  ["students", students],
  ["parents", parents],
  ["student_parents", studentParents],
  ["teacher_assignments", teacherAssignments],
  ["class_assignments", classAssignments],
  ["student_attendance", studentAttendance],
  ["teacher_attendance", teacherAttendance],
  ["exams", exams],
  ["exam_schedules", examSchedules],
  ["marks", marks],
  ["grading_scales", gradingScales],
  ["grade_bands", gradeBands],
  ["exam_results", examResults],
  ["fee_categories", feeCategories],
  ["fee_structures", feeStructures],
  ["student_fees", studentFees],
  ["invoices", invoices],
  ["fee_payments", feePayments],
  ["class_routines", classRoutines],
  ["announcements", announcements],
  ["notifications", notifications],
  ["audit_logs", auditLogs],
];

const authInfrastructureTables: Array<[string, PgTable]> = [
  ["accounts", accounts],
  ["sessions", sessions],
  ["verification_tokens", verificationTokens],
];

describe("multi-school schema", () => {
  it("defines schools and holidays with default school constants", () => {
    expect(schoolStatusEnum.enumValues).toEqual([
      "active",
      "suspended",
      "archived",
    ]);
    expect(DEFAULT_SCHOOL_ID).toBe("00000000-0000-4000-8000-000000000001");
    expect(DEFAULT_SCHOOL_CODE).toBe("EDUSYNC23");
    expect(DEFAULT_SCHOOL_NAME).toBe("EduSync 23 Demo School");
    expect(DEFAULT_WORKING_DAYS).toEqual([
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
    ]);

    expect(Object.keys(getTableColumns(schools))).toEqual(
      expect.arrayContaining([
        "id",
        "code",
        "name",
        "status",
        "contactEmail",
        "contactPhone",
        "address",
        "website",
        "logoUrl",
        "primaryColor",
        "workingDays",
        "createdAt",
        "updatedAt",
      ]),
    );

    const schoolsConfig = getTableConfig(schools);
    expect(schoolsConfig.indexes.map((index) => index.config.name)).toEqual(
      expect.arrayContaining(["schools_code_unique", "schools_status_idx"]),
    );

    expect(Object.keys(getTableColumns(schoolHolidays))).toEqual(
      expect.arrayContaining(["id", "schoolId", "date", "name"]),
    );

    const holidaysConfig = getTableConfig(schoolHolidays);
    expect(holidaysConfig.indexes.map((index) => index.config.name)).toEqual(
      expect.arrayContaining([
        "school_holidays_school_date_unique",
        "school_holidays_school_id_idx",
      ]),
    );
    expect(holidaysConfig.foreignKeys).toHaveLength(1);
    expect(holidaysConfig.foreignKeys[0]?.onDelete).toBe("cascade");
    expect(
      holidaysConfig.foreignKeys[0]?.reference().foreignTable,
    ).toBe(schools);
  });

  it("gives every school-owned table a school_id foreign key and index", () => {
    for (const [tableName, table] of schoolOwnedTables) {
      const columns = getTableColumns(table);
      expect(columns, tableName).toHaveProperty("schoolId");
      expect(columns.schoolId.notNull, tableName).toBe(tableName !== "audit_logs");

      const config = getTableConfig(table);
      const schoolForeignKey = config.foreignKeys.find(
        (foreignKey) =>
          foreignKey.reference().foreignTable === schools &&
          foreignKey.reference().columns.some((column) => column.name === "school_id"),
      );
      expect(schoolForeignKey, tableName).toBeDefined();
      expect(schoolForeignKey?.onDelete, tableName).toBe("cascade");

      const indexNames = config.indexes.map((index) => index.config.name);
      expect(indexNames, tableName).toContain(`${tableName}_school_id_idx`);
    }
  });

  it("keeps auth infrastructure tables outside school scope", () => {
    for (const [tableName, table] of authInfrastructureTables) {
      expect(getTableColumns(table), tableName).not.toHaveProperty("schoolId");
    }
  });

  it("scopes users to a school with school-scoped email and username uniqueness", () => {
    const columns = getTableColumns(users);
    expect(columns).toHaveProperty("schoolId");
    expect(columns.schoolId.notNull).toBe(false);
    expect(columns).toHaveProperty("username");

    const config = getTableConfig(users);
    expect(
      config.foreignKeys.some(
        (foreignKey) =>
          foreignKey.reference().foreignTable === schools &&
          foreignKey.onDelete === "cascade",
      ),
    ).toBe(true);

    const uniqueIndexes = config.indexes.filter((index) => index.config.unique);
    const indexColumns = new Map(
      uniqueIndexes.map((index) => [
        index.config.name,
        index.config.columns.map((column) =>
          column && "name" in column ? column.name : undefined,
        ),
      ]),
    );
    expect(indexColumns.get("users_school_email_unique")).toEqual([
      "school_id",
      "email",
    ]);
    expect(indexColumns.get("users_school_username_unique")).toEqual([
      "school_id",
      "username",
    ]);
  });

  it("includes school_id in composite domain uniqueness constraints", () => {
    const compositeUniqueIndexes: Array<[PgTable, string]> = [
      [academicSessions, "academic_sessions_name_unique"],
      [classes, "classes_session_name_unique"],
      [sections, "sections_class_name_unique"],
      [subjects, "subjects_name_unique"],
      [subjects, "subjects_code_unique"],
      [teachers, "teachers_employee_id_unique"],
      [students, "students_admission_number_unique"],
      [studentParents, "student_parents_student_unique"],
      [teacherAssignments, "teacher_assignments_unique"],
      [classAssignments, "class_assignments_section_unique"],
      [studentAttendance, "student_attendance_student_date_unique"],
      [teacherAttendance, "teacher_attendance_teacher_date_unique"],
      [exams, "exams_session_name_unique"],
      [examSchedules, "exam_schedules_exam_class_subject_unique"],
      [marks, "marks_exam_schedule_student_unique"],
      [gradingScales, "grading_scales_name_unique"],
      [gradeBands, "grade_bands_scale_grade_unique"],
      [examResults, "exam_results_exam_student_unique"],
      [feeCategories, "fee_categories_name_unique"],
      [feeStructures, "fee_structures_session_category_class_name_unique"],
      [studentFees, "student_fees_student_structure_unique"],
      [invoices, "invoices_invoice_number_unique"],
      [invoices, "invoices_student_fee_unique"],
      [feePayments, "fee_payments_receipt_number_unique"],
      [classRoutines, "class_routines_class_slot_unique"],
    ];

    for (const [table, indexName] of compositeUniqueIndexes) {
      const index = getTableConfig(table).indexes.find(
        (candidate) => candidate.config.name === indexName,
      );
      expect(index, indexName).toBeDefined();
      expect(index?.config.unique, indexName).toBe(true);
      expect(
        index?.config.columns.map((column) =>
          column && "name" in column ? column.name : undefined,
        ),
        indexName,
      ).toContain("school_id");
    }
  });
});
