import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { classes, sections, subjects } from "./academics";
import { users } from "./auth";
import { DEFAULT_SCHOOL_ID, schools } from "./schools";

export const studentStatusEnum = pgEnum("student_status", [
  "active",
  "inactive",
  "graduated",
  "transferred",
]);

export const teacherStatusEnum = pgEnum("teacher_status", [
  "active",
  "inactive",
  "on_leave",
]);

export const parentRelationshipEnum = pgEnum("parent_relationship", [
  "father",
  "mother",
  "guardian",
  "other",
]);

export const teachers = pgTable(
  "teachers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    employeeId: text("employee_id").notNull(),
    phone: text("phone"),
    address: text("address"),
    qualification: text("qualification"),
    joiningDate: date("joining_date"),
    status: teacherStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("teachers_user_id_unique").on(table.userId),
    uniqueIndex("teachers_employee_id_unique").on(
      table.schoolId,
      table.employeeId,
    ),
    index("teachers_school_id_idx").on(table.schoolId),
    index("teachers_status_idx").on(table.status),
  ],
);

export const students = pgTable(
  "students",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    admissionNumber: text("admission_number").notNull(),
    classId: uuid("class_id").references(() => classes.id, {
      onDelete: "set null",
    }),
    sectionId: uuid("section_id").references(() => sections.id, {
      onDelete: "set null",
    }),
    dateOfBirth: date("date_of_birth"),
    admissionDate: date("admission_date").notNull(),
    phone: text("phone"),
    address: text("address"),
    status: studentStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("students_user_id_unique").on(table.userId),
    uniqueIndex("students_admission_number_unique").on(
      table.schoolId,
      table.admissionNumber,
    ),
    index("students_school_id_idx").on(table.schoolId),
    index("students_class_id_idx").on(table.classId),
    index("students_section_id_idx").on(table.sectionId),
    index("students_status_idx").on(table.status),
  ],
);

export const parents = pgTable(
  "parents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    phone: text("phone"),
    occupation: text("occupation"),
    address: text("address"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("parents_user_id_unique").on(table.userId),
    index("parents_school_id_idx").on(table.schoolId),
  ],
);

export const studentParents = pgTable(
  "student_parents",
  {
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id")
      .notNull()
      .references(() => parents.id, { onDelete: "cascade" }),
    relationship: parentRelationshipEnum("relationship").notNull(),
    isPrimary: boolean("is_primary").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.studentId, table.parentId] }),
    uniqueIndex("student_parents_student_unique").on(
      table.schoolId,
      table.studentId,
    ),
    index("student_parents_school_id_idx").on(table.schoolId),
    index("student_parents_parent_id_idx").on(table.parentId),
  ],
);

export const teacherAssignments = pgTable(
  "teacher_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("teacher_assignments_unique").on(
      table.schoolId,
      table.teacherId,
      table.subjectId,
      table.classId,
      table.sectionId,
    ),
    index("teacher_assignments_school_id_idx").on(table.schoolId),
    index("teacher_assignments_subject_id_idx").on(table.subjectId),
    index("teacher_assignments_class_id_idx").on(table.classId),
    index("teacher_assignments_section_id_idx").on(table.sectionId),
  ],
);

export const classAssignments = pgTable(
  "class_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("class_assignments_section_unique").on(
      table.schoolId,
      table.classId,
      table.sectionId,
    ),
    index("class_assignments_school_id_idx").on(table.schoolId),
    index("class_assignments_teacher_id_idx").on(table.teacherId),
    index("class_assignments_class_id_idx").on(table.classId),
    index("class_assignments_section_id_idx").on(table.sectionId),
  ],
);

export const teachersRelations = relations(teachers, ({ one, many }) => ({
  user: one(users, {
    fields: [teachers.userId],
    references: [users.id],
  }),
  assignments: many(teacherAssignments),
  classAssignments: many(classAssignments),
}));

export const studentsRelations = relations(students, ({ one, many }) => ({
  user: one(users, {
    fields: [students.userId],
    references: [users.id],
  }),
  class: one(classes, {
    fields: [students.classId],
    references: [classes.id],
  }),
  section: one(sections, {
    fields: [students.sectionId],
    references: [sections.id],
  }),
  parents: many(studentParents),
}));

export const parentsRelations = relations(parents, ({ one, many }) => ({
  user: one(users, {
    fields: [parents.userId],
    references: [users.id],
  }),
  children: many(studentParents),
}));

export const studentParentsRelations = relations(
  studentParents,
  ({ one }) => ({
    student: one(students, {
      fields: [studentParents.studentId],
      references: [students.id],
    }),
    parent: one(parents, {
      fields: [studentParents.parentId],
      references: [parents.id],
    }),
  }),
);

export const teacherAssignmentsRelations = relations(
  teacherAssignments,
  ({ one }) => ({
    teacher: one(teachers, {
      fields: [teacherAssignments.teacherId],
      references: [teachers.id],
    }),
    subject: one(subjects, {
      fields: [teacherAssignments.subjectId],
      references: [subjects.id],
    }),
    class: one(classes, {
      fields: [teacherAssignments.classId],
      references: [classes.id],
    }),
    section: one(sections, {
      fields: [teacherAssignments.sectionId],
      references: [sections.id],
    }),
  }),
);

export const classAssignmentsRelations = relations(
  classAssignments,
  ({ one }) => ({
    teacher: one(teachers, {
      fields: [classAssignments.teacherId],
      references: [teachers.id],
    }),
    class: one(classes, {
      fields: [classAssignments.classId],
      references: [classes.id],
    }),
    section: one(sections, {
      fields: [classAssignments.sectionId],
      references: [sections.id],
    }),
  }),
);

export type StudentStatus = (typeof studentStatusEnum.enumValues)[number];
export type TeacherStatus = (typeof teacherStatusEnum.enumValues)[number];
export type ParentRelationship =
  (typeof parentRelationshipEnum.enumValues)[number];
export type Teacher = typeof teachers.$inferSelect;
export type NewTeacher = typeof teachers.$inferInsert;
export type Student = typeof students.$inferSelect;
export type NewStudent = typeof students.$inferInsert;
export type Parent = typeof parents.$inferSelect;
export type NewParent = typeof parents.$inferInsert;
export type StudentParent = typeof studentParents.$inferSelect;
export type NewStudentParent = typeof studentParents.$inferInsert;
export type TeacherAssignment = typeof teacherAssignments.$inferSelect;
export type NewTeacherAssignment = typeof teacherAssignments.$inferInsert;
export type ClassAssignment = typeof classAssignments.$inferSelect;
export type NewClassAssignment = typeof classAssignments.$inferInsert;
