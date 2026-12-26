import { relations } from "drizzle-orm";
import {
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { classes, sections, subjects } from "./academics";
import { teachers } from "./people";
import { DEFAULT_SCHOOL_ID, schools } from "./schools";

export const weekDayEnum = pgEnum("week_day", [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
]);

export const classRoutines = pgTable(
  "class_routines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id").references(() => teachers.id, {
      onDelete: "set null",
    }),
    dayOfWeek: weekDayEnum("day_of_week").notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    room: text("room"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("class_routines_class_slot_unique").on(
      table.schoolId,
      table.classId,
      table.sectionId,
      table.dayOfWeek,
      table.startTime,
    ),
    index("class_routines_school_id_idx").on(table.schoolId),
    index("class_routines_class_id_idx").on(table.classId),
    index("class_routines_section_id_idx").on(table.sectionId),
    index("class_routines_subject_id_idx").on(table.subjectId),
    index("class_routines_teacher_id_idx").on(table.teacherId),
  ],
);

export const classRoutinesRelations = relations(
  classRoutines,
  ({ one }) => ({
    class: one(classes, {
      fields: [classRoutines.classId],
      references: [classes.id],
    }),
    section: one(sections, {
      fields: [classRoutines.sectionId],
      references: [sections.id],
    }),
    subject: one(subjects, {
      fields: [classRoutines.subjectId],
      references: [subjects.id],
    }),
    teacher: one(teachers, {
      fields: [classRoutines.teacherId],
      references: [teachers.id],
    }),
  }),
);

export type WeekDay = (typeof weekDayEnum.enumValues)[number];
export type ClassRoutine = typeof classRoutines.$inferSelect;
export type NewClassRoutine = typeof classRoutines.$inferInsert;
