import { getTableColumns } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  feeCategories,
  feeFrequencyEnum,
  feePayments,
  feeStructures,
  feeTransactionTypeEnum,
  invoices,
  invoiceStatusEnum,
  paymentMethodEnum,
  studentFeeStatusEnum,
  studentFees,
} from "@/lib/db/schema";

describe("fee schema", () => {
  it("defines fee, payment, and invoice enums", () => {
    expect(feeFrequencyEnum.enumValues).toEqual([
      "one_time",
      "monthly",
      "quarterly",
      "yearly",
      "per_term",
    ]);
    expect(studentFeeStatusEnum.enumValues).toEqual([
      "pending",
      "partial",
      "paid",
      "overdue",
      "waived",
    ]);
    expect(paymentMethodEnum.enumValues).toEqual([
      "cash",
      "card",
      "bank_transfer",
      "mobile_wallet",
      "other",
    ]);
    expect(invoiceStatusEnum.enumValues).toEqual([
      "draft",
      "issued",
      "partially_paid",
      "paid",
      "overdue",
      "cancelled",
    ]);
    expect(feeTransactionTypeEnum.enumValues).toEqual([
      "payment",
      "refund",
      "void",
    ]);
  });

  it("defines categories, structures, assignments, invoices, and payments", () => {
    expect(Object.keys(getTableColumns(feeCategories))).toEqual(
      expect.arrayContaining(["name", "description", "isActive"]),
    );
    expect(Object.keys(getTableColumns(feeStructures))).toEqual(
      expect.arrayContaining([
        "categoryId",
        "academicSessionId",
        "classId",
        "amount",
        "frequency",
      ]),
    );
    expect(Object.keys(getTableColumns(studentFees))).toEqual(
      expect.arrayContaining([
        "studentId",
        "feeStructureId",
        "amountDue",
        "discount",
        "status",
      ]),
    );
    expect(Object.keys(getTableColumns(invoices))).toEqual(
      expect.arrayContaining([
        "studentFeeId",
        "invoiceNumber",
        "amount",
        "status",
      ]),
    );
    expect(Object.keys(getTableColumns(feePayments))).toEqual(
      expect.arrayContaining([
        "studentFeeId",
        "invoiceId",
        "transactionType",
        "relatedPaymentId",
        "receiptNumber",
        "receiptSnapshot",
        "amount",
        "method",
        "recordedById",
      ]),
    );
    expect(Object.keys(getTableColumns(feePayments))).not.toContain(
      "updatedAt",
    );
  });

  it("enforces unique fee assignments, invoices, receipts, and structures", () => {
    expect(
      getTableConfig(feeStructures).indexes.map((index) => index.config.name),
    ).toContain("fee_structures_session_category_class_name_unique");
    expect(
      getTableConfig(studentFees).indexes.map((index) => index.config.name),
    ).toContain("student_fees_student_structure_unique");
    expect(
      getTableConfig(invoices).indexes.map((index) => index.config.name),
    ).toEqual(
      expect.arrayContaining([
        "invoices_invoice_number_unique",
        "invoices_student_fee_unique",
      ]),
    );
    expect(
      getTableConfig(feePayments).indexes.map((index) => index.config.name),
    ).toEqual(
      expect.arrayContaining([
        "fee_payments_receipt_number_unique",
        "fee_payments_single_void_unique",
      ]),
    );
  });
});
