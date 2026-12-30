import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { academicSessions, classes, subjects } from "./academics";
import { users } from "./auth";
import { students } from "./people";
import { DEFAULT_SCHOOL_ID, schools } from "./schools";

export const examStatusEnum = pgEnum("exam_status", [
  "draft",
  "scheduled",
  "ongoing",
  "completed",
  "published",
]);

export const examResultStatusEnum = pgEnum("exam_result_status", [
  "pass",
  "fail",
  "incomplete",
]);

export const examResultPublicationStatusEnum = pgEnum(
  "exam_result_publication_status",
  ["draft", "published"],
);

export const exams = pgTable(
  "exams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    academicSessionId: uuid("academic_session_id")
      .notNull()
      .references(() => academicSessions.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    startDate: date("start_date"),
    endDate: date("end_date"),
    status: examStatusEnum("status").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("exams_session_name_unique").on(
      table.schoolId,
      table.academicSessionId,
      table.name,
    ),
    index("exams_school_id_idx").on(table.schoolId),
    index("exams_status_idx").on(table.status),
  ],
);

export const examSchedules = pgTable(
  "exam_schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    examId: uuid("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    examDate: date("exam_date").notNull(),
    startTime: time("start_time"),
    durationMinutes: integer("duration_minutes"),
    room: text("room"),
    maxMarks: integer("max_marks").notNull().default(100),
    passingMarks: integer("passing_marks").notNull().default(33),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("exam_schedules_exam_class_subject_unique").on(
      table.schoolId,
      table.examId,
      table.classId,
      table.subjectId,
    ),
    index("exam_schedules_school_id_idx").on(table.schoolId),
    index("exam_schedules_exam_id_idx").on(table.examId),
    index("exam_schedules_class_id_idx").on(table.classId),
    index("exam_schedules_exam_date_idx").on(table.examDate),
  ],
);

export const marks = pgTable(
  "marks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    examScheduleId: uuid("exam_schedule_id")
      .notNull()
      .references(() => examSchedules.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    marksObtained: doublePrecision("marks_obtained").notNull(),
    isAbsent: boolean("is_absent").notNull().default(false),
    remarks: text("remarks"),
    enteredById: uuid("entered_by_id").references(() => users.id, {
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
    uniqueIndex("marks_exam_schedule_student_unique").on(
      table.schoolId,
      table.examScheduleId,
      table.studentId,
    ),
    index("marks_school_id_idx").on(table.schoolId),
    index("marks_student_id_idx").on(table.studentId),
  ],
);

export const gradingScales = pgTable(
  "grading_scales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    name: text("name").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("grading_scales_name_unique").on(table.schoolId, table.name),
    index("grading_scales_school_id_idx").on(table.schoolId),
  ],
);

export const gradeBands = pgTable(
  "grade_bands",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    gradingScaleId: uuid("grading_scale_id")
      .notNull()
      .references(() => gradingScales.id, { onDelete: "cascade" }),
    grade: text("grade").notNull(),
    minPercentage: doublePrecision("min_percentage").notNull(),
    maxPercentage: doublePrecision("max_percentage").notNull(),
    gradePoint: doublePrecision("grade_point"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("grade_bands_scale_grade_unique").on(
      table.schoolId,
      table.gradingScaleId,
      table.grade,
    ),
    index("grade_bands_school_id_idx").on(table.schoolId),
    index("grade_bands_scale_id_idx").on(table.gradingScaleId),
  ],
);

export const examResults = pgTable(
  "exam_results",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    examId: uuid("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    totalMarks: doublePrecision("total_marks").notNull(),
    obtainedMarks: doublePrecision("obtained_marks").notNull(),
    percentage: doublePrecision("percentage").notNull(),
    grade: text("grade"),
    gradePoint: doublePrecision("grade_point"),
    status: examResultStatusEnum("status").notNull().default("incomplete"),
    publicationStatus: examResultPublicationStatusEnum("publication_status")
      .notNull()
      .default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    publishedById: uuid("published_by_id").references(() => users.id, {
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
    uniqueIndex("exam_results_exam_student_unique").on(
      table.schoolId,
      table.examId,
      table.studentId,
    ),
    index("exam_results_school_id_idx").on(table.schoolId),
    index("exam_results_student_id_idx").on(table.studentId),
  ],
);

export const examsRelations = relations(exams, ({ one, many }) => ({
  academicSession: one(academicSessions, {
    fields: [exams.academicSessionId],
    references: [academicSessions.id],
  }),
  schedules: many(examSchedules),
  results: many(examResults),
}));

export const examSchedulesRelations = relations(
  examSchedules,
  ({ one, many }) => ({
    exam: one(exams, {
      fields: [examSchedules.examId],
      references: [exams.id],
    }),
    class: one(classes, {
      fields: [examSchedules.classId],
      references: [classes.id],
    }),
    subject: one(subjects, {
      fields: [examSchedules.subjectId],
      references: [subjects.id],
    }),
    marks: many(marks),
  }),
);

export const marksRelations = relations(marks, ({ one }) => ({
  examSchedule: one(examSchedules, {
    fields: [marks.examScheduleId],
    references: [examSchedules.id],
  }),
  student: one(students, {
    fields: [marks.studentId],
    references: [students.id],
  }),
  enteredBy: one(users, {
    fields: [marks.enteredById],
    references: [users.id],
  }),
}));

export const gradingScalesRelations = relations(
  gradingScales,
  ({ many }) => ({
    bands: many(gradeBands),
  }),
);

export const gradeBandsRelations = relations(gradeBands, ({ one }) => ({
  gradingScale: one(gradingScales, {
    fields: [gradeBands.gradingScaleId],
    references: [gradingScales.id],
  }),
}));

export const examResultsRelations = relations(examResults, ({ one }) => ({
  exam: one(exams, {
    fields: [examResults.examId],
    references: [exams.id],
  }),
  student: one(students, {
    fields: [examResults.studentId],
    references: [students.id],
  }),
  publishedBy: one(users, {
    fields: [examResults.publishedById],
    references: [users.id],
  }),
}));

export type ExamStatus = (typeof examStatusEnum.enumValues)[number];
export type ExamResultStatus = (typeof examResultStatusEnum.enumValues)[number];
export type ExamResultPublicationStatus =
  (typeof examResultPublicationStatusEnum.enumValues)[number];
export type Exam = typeof exams.$inferSelect;
export type NewExam = typeof exams.$inferInsert;
export type ExamSchedule = typeof examSchedules.$inferSelect;
export type NewExamSchedule = typeof examSchedules.$inferInsert;
export type Mark = typeof marks.$inferSelect;
export type NewMark = typeof marks.$inferInsert;
export type GradingScale = typeof gradingScales.$inferSelect;
export type NewGradingScale = typeof gradingScales.$inferInsert;
export type GradeBand = typeof gradeBands.$inferSelect;
export type NewGradeBand = typeof gradeBands.$inferInsert;
export type ExamResult = typeof examResults.$inferSelect;
export type NewExamResult = typeof examResults.$inferInsert;
