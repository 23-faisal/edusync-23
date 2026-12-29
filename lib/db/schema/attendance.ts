import { relations } from "drizzle-orm";
import {
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { classes, sections } from "./academics";
import { users } from "./auth";
import { parents, students, teachers } from "./people";
import { DEFAULT_SCHOOL_ID, schools } from "./schools";

export const attendanceStatusEnum = pgEnum("attendance_status", [
  "present",
  "absent",
  "late",
  "excused",
]);

export const attendanceAlertRuleEnum = pgEnum("attendance_alert_rule", [
  "consecutive",
  "monthly",
]);

export const attendanceParentContactMethodEnum = pgEnum(
  "attendance_parent_contact_method",
  ["call", "sms", "meeting", "other"],
);

export const studentAttendance = pgTable(
  "student_attendance",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    classId: uuid("class_id").references(() => classes.id, {
      onDelete: "set null",
    }),
    sectionId: uuid("section_id").references(() => sections.id, {
      onDelete: "set null",
    }),
    date: date("date").notNull(),
    status: attendanceStatusEnum("status").notNull().default("present"),
    remarks: text("remarks"),
    recordedById: uuid("recorded_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("student_attendance_student_date_unique").on(
      table.schoolId,
      table.studentId,
      table.date,
    ),
    index("student_attendance_school_id_idx").on(table.schoolId),
    index("student_attendance_date_idx").on(table.date),
    index("student_attendance_class_date_idx").on(table.classId, table.date),
    index("student_attendance_section_date_idx").on(
      table.sectionId,
      table.date,
    ),
  ],
);

export const teacherAttendance = pgTable(
  "teacher_attendance",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    status: attendanceStatusEnum("status").notNull().default("present"),
    remarks: text("remarks"),
    recordedById: uuid("recorded_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("teacher_attendance_teacher_date_unique").on(
      table.schoolId,
      table.teacherId,
      table.date,
    ),
    index("teacher_attendance_school_id_idx").on(table.schoolId),
    index("teacher_attendance_date_idx").on(table.date),
  ],
);

export const staffAttendance = pgTable(
  "staff_attendance",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    status: attendanceStatusEnum("status").notNull().default("present"),
    remarks: text("remarks"),
    recordedById: uuid("recorded_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("staff_attendance_school_user_date_unique").on(
      table.schoolId,
      table.userId,
      table.date,
    ),
    index("staff_attendance_school_id_idx").on(table.schoolId),
    index("staff_attendance_date_idx").on(table.date),
    index("staff_attendance_user_idx").on(table.userId),
  ],
);

export const attendanceAlerts = pgTable(
  "attendance_alerts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    recipientUserId: uuid("recipient_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    classId: uuid("class_id").references(() => classes.id, {
      onDelete: "set null",
    }),
    sectionId: uuid("section_id").references(() => sections.id, {
      onDelete: "set null",
    }),
    rule: attendanceAlertRuleEnum("rule").notNull(),
    month: text("month").notNull(),
    threshold: integer("threshold").notNull(),
    absenceCount: integer("absence_count").notNull(),
    triggerDate: date("trigger_date").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("attendance_alerts_student_rule_month_unique").on(
      table.schoolId,
      table.studentId,
      table.rule,
      table.month,
    ),
    index("attendance_alerts_school_id_idx").on(table.schoolId),
    index("attendance_alerts_recipient_read_idx").on(
      table.recipientUserId,
      table.readAt,
    ),
    index("attendance_alerts_student_id_idx").on(table.studentId),
    index("attendance_alerts_created_at_idx").on(table.createdAt),
  ],
);

export const attendanceParentContacts = pgTable(
  "attendance_parent_contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id").references(() => parents.id, {
      onDelete: "set null",
    }),
    alertId: uuid("alert_id").references(() => attendanceAlerts.id, {
      onDelete: "set null",
    }),
    method: attendanceParentContactMethodEnum("method")
      .notNull()
      .default("call"),
    contactedAt: timestamp("contacted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    note: text("note").notNull(),
    recordedById: uuid("recorded_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("attendance_parent_contacts_school_id_idx").on(table.schoolId),
    index("attendance_parent_contacts_student_id_idx").on(table.studentId),
    index("attendance_parent_contacts_parent_id_idx").on(table.parentId),
    index("attendance_parent_contacts_alert_id_idx").on(table.alertId),
    index("attendance_parent_contacts_created_at_idx").on(table.createdAt),
  ],
);

export const studentAttendanceRelations = relations(
  studentAttendance,
  ({ one }) => ({
    student: one(students, {
      fields: [studentAttendance.studentId],
      references: [students.id],
    }),
    class: one(classes, {
      fields: [studentAttendance.classId],
      references: [classes.id],
    }),
    section: one(sections, {
      fields: [studentAttendance.sectionId],
      references: [sections.id],
    }),
    recordedBy: one(users, {
      fields: [studentAttendance.recordedById],
      references: [users.id],
    }),
  }),
);

export const teacherAttendanceRelations = relations(
  teacherAttendance,
  ({ one }) => ({
    teacher: one(teachers, {
      fields: [teacherAttendance.teacherId],
      references: [teachers.id],
    }),
    recordedBy: one(users, {
      fields: [teacherAttendance.recordedById],
      references: [users.id],
    }),
  }),
);

export const attendanceAlertsRelations = relations(
  attendanceAlerts,
  ({ one }) => ({
    student: one(students, {
      fields: [attendanceAlerts.studentId],
      references: [students.id],
    }),
    recipient: one(users, {
      fields: [attendanceAlerts.recipientUserId],
      references: [users.id],
    }),
    class: one(classes, {
      fields: [attendanceAlerts.classId],
      references: [classes.id],
    }),
    section: one(sections, {
      fields: [attendanceAlerts.sectionId],
      references: [sections.id],
    }),
  }),
);

export const attendanceParentContactsRelations = relations(
  attendanceParentContacts,
  ({ one }) => ({
    student: one(students, {
      fields: [attendanceParentContacts.studentId],
      references: [students.id],
    }),
    parent: one(parents, {
      fields: [attendanceParentContacts.parentId],
      references: [parents.id],
    }),
    alert: one(attendanceAlerts, {
      fields: [attendanceParentContacts.alertId],
      references: [attendanceAlerts.id],
    }),
    recordedBy: one(users, {
      fields: [attendanceParentContacts.recordedById],
      references: [users.id],
    }),
  }),
);

export const staffAttendanceRelations = relations(
  staffAttendance,
  ({ one }) => ({
    user: one(users, {
      fields: [staffAttendance.userId],
      references: [users.id],
    }),
    recordedBy: one(users, {
      fields: [staffAttendance.recordedById],
      references: [users.id],
    }),
  }),
);

export type AttendanceStatus = (typeof attendanceStatusEnum.enumValues)[number];
export type AttendanceAlertRule = (typeof attendanceAlertRuleEnum.enumValues)[number];
export type AttendanceParentContactMethod =
  (typeof attendanceParentContactMethodEnum.enumValues)[number];
export type AttendanceAlert = typeof attendanceAlerts.$inferSelect;
export type NewAttendanceAlert = typeof attendanceAlerts.$inferInsert;
export type AttendanceParentContact =
  typeof attendanceParentContacts.$inferSelect;
export type NewAttendanceParentContact =
  typeof attendanceParentContacts.$inferInsert;
export type StudentAttendance = typeof studentAttendance.$inferSelect;
export type NewStudentAttendance = typeof studentAttendance.$inferInsert;
export type TeacherAttendance = typeof teacherAttendance.$inferSelect;
export type NewTeacherAttendance = typeof teacherAttendance.$inferInsert;
export type StaffAttendance = typeof staffAttendance.$inferSelect;
export type NewStaffAttendance = typeof staffAttendance.$inferInsert;
