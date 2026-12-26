import { relations } from "drizzle-orm";
import {
  date,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const DEFAULT_SCHOOL_ID = "00000000-0000-4000-8000-000000000001";
export const DEFAULT_SCHOOL_CODE = "EDUSYNC23";
export const DEFAULT_SCHOOL_NAME = "EduSync 23 Demo School";
export const DEFAULT_WORKING_DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
];

export const schoolStatusEnum = pgEnum("school_status", [
  "active",
  "suspended",
  "archived",
]);

export const schools = pgTable(
  "schools",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    status: schoolStatusEnum("status").notNull().default("active"),
    contactEmail: text("contact_email"),
    contactPhone: text("contact_phone"),
    address: text("address"),
    website: text("website"),
    logoUrl: text("logo_url"),
    primaryColor: text("primary_color"),
    workingDays: jsonb("working_days")
      .$type<string[]>()
      .notNull()
      .default(DEFAULT_WORKING_DAYS),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("schools_code_unique").on(table.code),
    index("schools_status_idx").on(table.status),
  ],
);

export const schoolHolidays = pgTable(
  "school_holidays",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    name: text("name"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("school_holidays_school_date_unique").on(
      table.schoolId,
      table.date,
    ),
    index("school_holidays_school_id_idx").on(table.schoolId),
  ],
);

export const schoolsRelations = relations(schools, ({ many }) => ({
  holidays: many(schoolHolidays),
}));

export const schoolHolidaysRelations = relations(
  schoolHolidays,
  ({ one }) => ({
    school: one(schools, {
      fields: [schoolHolidays.schoolId],
      references: [schools.id],
    }),
  }),
);

export type SchoolStatus = (typeof schoolStatusEnum.enumValues)[number];
export type School = typeof schools.$inferSelect;
export type NewSchool = typeof schools.$inferInsert;
export type SchoolHoliday = typeof schoolHolidays.$inferSelect;
export type NewSchoolHoliday = typeof schoolHolidays.$inferInsert;
