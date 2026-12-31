import { relations, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  date,
  doublePrecision,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import type { FeeReceiptSnapshot } from "../../fees/types";
import { academicSessions, classes } from "./academics";
import { users } from "./auth";
import { students } from "./people";
import { DEFAULT_SCHOOL_ID, schools } from "./schools";

export const feeFrequencyEnum = pgEnum("fee_frequency", [
  "one_time",
  "monthly",
  "quarterly",
  "yearly",
  "per_term",
]);

export const studentFeeStatusEnum = pgEnum("student_fee_status", [
  "pending",
  "partial",
  "paid",
  "overdue",
  "waived",
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "cash",
  "card",
  "bank_transfer",
  "mobile_wallet",
  "other",
]);

export const feeTransactionTypeEnum = pgEnum("fee_transaction_type", [
  "payment",
  "refund",
  "void",
]);

export const invoiceStatusEnum = pgEnum("invoice_status", [
  "draft",
  "issued",
  "partially_paid",
  "paid",
  "overdue",
  "cancelled",
]);

export const feeCategories = pgTable(
  "fee_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    name: text("name").notNull(),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("fee_categories_name_unique").on(table.schoolId, table.name),
    index("fee_categories_school_id_idx").on(table.schoolId),
  ],
);

export const feeStructures = pgTable(
  "fee_structures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => feeCategories.id, { onDelete: "cascade" }),
    academicSessionId: uuid("academic_session_id")
      .notNull()
      .references(() => academicSessions.id, { onDelete: "cascade" }),
    classId: uuid("class_id").references(() => classes.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    amount: doublePrecision("amount").notNull(),
    frequency: feeFrequencyEnum("frequency").notNull().default("one_time"),
    dueDate: date("due_date"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("fee_structures_session_category_class_name_unique").on(
      table.schoolId,
      table.academicSessionId,
      table.categoryId,
      table.classId,
      table.name,
    ),
    index("fee_structures_school_id_idx").on(table.schoolId),
    index("fee_structures_academic_session_id_idx").on(
      table.academicSessionId,
    ),
    index("fee_structures_class_id_idx").on(table.classId),
  ],
);

export const studentFees = pgTable(
  "student_fees",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    feeStructureId: uuid("fee_structure_id")
      .notNull()
      .references(() => feeStructures.id, { onDelete: "cascade" }),
    amountDue: doublePrecision("amount_due").notNull(),
    discount: doublePrecision("discount").notNull().default(0),
    dueDate: date("due_date"),
    status: studentFeeStatusEnum("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("student_fees_student_structure_unique").on(
      table.schoolId,
      table.studentId,
      table.feeStructureId,
    ),
    index("student_fees_school_id_idx").on(table.schoolId),
    index("student_fees_student_id_idx").on(table.studentId),
    index("student_fees_status_idx").on(table.status),
  ],
);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    studentFeeId: uuid("student_fee_id")
      .notNull()
      .references(() => studentFees.id, { onDelete: "cascade" }),
    invoiceNumber: text("invoice_number").notNull(),
    amount: doublePrecision("amount").notNull(),
    dueDate: date("due_date"),
    status: invoiceStatusEnum("status").notNull().default("issued"),
    issuedAt: timestamp("issued_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("invoices_invoice_number_unique").on(
      table.schoolId,
      table.invoiceNumber,
    ),
    uniqueIndex("invoices_student_fee_unique").on(
      table.schoolId,
      table.studentFeeId,
    ),
    index("invoices_school_id_idx").on(table.schoolId),
    index("invoices_status_idx").on(table.status),
  ],
);

export const feePayments = pgTable(
  "fee_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" })
      .default(DEFAULT_SCHOOL_ID),
    studentFeeId: uuid("student_fee_id")
      .notNull()
      .references(() => studentFees.id, { onDelete: "cascade" }),
    invoiceId: uuid("invoice_id").references(() => invoices.id, {
      onDelete: "set null",
    }),
    transactionType: feeTransactionTypeEnum("transaction_type")
      .notNull()
      .default("payment"),
    relatedPaymentId: uuid("related_payment_id").references(
      (): AnyPgColumn => feePayments.id,
      { onDelete: "restrict" },
    ),
    receiptNumber: text("receipt_number").notNull(),
    receiptSnapshot: jsonb("receipt_snapshot")
      .$type<FeeReceiptSnapshot>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    amount: doublePrecision("amount").notNull(),
    method: paymentMethodEnum("method").notNull().default("cash"),
    paidAt: timestamp("paid_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    reference: text("reference"),
    notes: text("notes"),
    recordedById: uuid("recorded_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("fee_payments_receipt_number_unique").on(
      table.schoolId,
      table.receiptNumber,
    ),
    uniqueIndex("fee_payments_single_void_unique")
      .on(table.schoolId, table.relatedPaymentId)
      .where(sql`${table.transactionType} = 'void'`),
    index("fee_payments_school_id_idx").on(table.schoolId),
    index("fee_payments_student_fee_id_idx").on(table.studentFeeId),
    index("fee_payments_related_payment_id_idx").on(table.relatedPaymentId),
    index("fee_payments_transaction_type_idx").on(table.transactionType),
    index("fee_payments_paid_at_idx").on(table.paidAt),
  ],
);

export const feeCategoriesRelations = relations(
  feeCategories,
  ({ many }) => ({
    structures: many(feeStructures),
  }),
);

export const feeStructuresRelations = relations(
  feeStructures,
  ({ one, many }) => ({
    category: one(feeCategories, {
      fields: [feeStructures.categoryId],
      references: [feeCategories.id],
    }),
    academicSession: one(academicSessions, {
      fields: [feeStructures.academicSessionId],
      references: [academicSessions.id],
    }),
    class: one(classes, {
      fields: [feeStructures.classId],
      references: [classes.id],
    }),
    studentFees: many(studentFees),
  }),
);

export const studentFeesRelations = relations(studentFees, ({ one, many }) => ({
  student: one(students, {
    fields: [studentFees.studentId],
    references: [students.id],
  }),
  feeStructure: one(feeStructures, {
    fields: [studentFees.feeStructureId],
    references: [feeStructures.id],
  }),
  invoices: many(invoices),
  payments: many(feePayments),
}));

export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  studentFee: one(studentFees, {
    fields: [invoices.studentFeeId],
    references: [studentFees.id],
  }),
  payments: many(feePayments),
}));

export const feePaymentsRelations = relations(feePayments, ({ one }) => ({
  studentFee: one(studentFees, {
    fields: [feePayments.studentFeeId],
    references: [studentFees.id],
  }),
  invoice: one(invoices, {
    fields: [feePayments.invoiceId],
    references: [invoices.id],
  }),
  recordedBy: one(users, {
    fields: [feePayments.recordedById],
    references: [users.id],
  }),
}));

export type FeeFrequency = (typeof feeFrequencyEnum.enumValues)[number];
export type StudentFeeStatus = (typeof studentFeeStatusEnum.enumValues)[number];
export type PaymentMethod = (typeof paymentMethodEnum.enumValues)[number];
export type FeeTransactionType =
  (typeof feeTransactionTypeEnum.enumValues)[number];
export type InvoiceStatus = (typeof invoiceStatusEnum.enumValues)[number];
export type FeeCategory = typeof feeCategories.$inferSelect;
export type NewFeeCategory = typeof feeCategories.$inferInsert;
export type FeeStructure = typeof feeStructures.$inferSelect;
export type NewFeeStructure = typeof feeStructures.$inferInsert;
export type StudentFee = typeof studentFees.$inferSelect;
export type NewStudentFee = typeof studentFees.$inferInsert;
export type Invoice = typeof invoices.$inferSelect;
export type NewInvoice = typeof invoices.$inferInsert;
export type FeePayment = typeof feePayments.$inferSelect;
export type NewFeePayment = typeof feePayments.$inferInsert;
