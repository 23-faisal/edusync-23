import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  academicSessions,
  classes,
  feeCategories,
  feePayments,
  feeStructures,
  invoices,
  sections,
  studentFees,
  students,
  users,
} from "@/lib/db/schema";
import { getStudentFeeWorkspace } from "@/lib/fees/queries";
import type {
  FeeLedgerRow,
  FeeReceiptSnapshot,
  PaymentWorkspace,
} from "@/lib/fees/types";
import { calculateReversibleAmount } from "@/lib/payments/ledger";

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

function getSnapshotRecordedByName(
  snapshot: FeeReceiptSnapshot | null | undefined,
): string | null {
  if (!snapshot || typeof snapshot !== "object") {
    return null;
  }

  return snapshot.recordedBy?.name ?? null;
}

export async function getPaymentWorkspace(
  schoolId: string,
): Promise<PaymentWorkspace> {
  if (!isUuid(schoolId)) {
    return { fees: [], transactions: [] };
  }

  const [feeWorkspace, transactionRows] = await Promise.all([
    getStudentFeeWorkspace(schoolId),
    db
      .select({
        id: feePayments.id,
        receiptNumber: feePayments.receiptNumber,
        transactionType: feePayments.transactionType,
        amount: feePayments.amount,
        method: feePayments.method,
        paidAt: feePayments.paidAt,
        reference: feePayments.reference,
        notes: feePayments.notes,
        studentFeeId: feePayments.studentFeeId,
        relatedPaymentId: feePayments.relatedPaymentId,
        recordedById: feePayments.recordedById,
        receiptSnapshot: feePayments.receiptSnapshot,
        studentId: studentFees.studentId,
        studentName: users.name,
        admissionNumber: students.admissionNumber,
        className: classes.name,
        sectionName: sections.name,
        categoryName: feeCategories.name,
        structureName: feeStructures.name,
        academicSessionName: academicSessions.name,
        invoiceNumber: invoices.invoiceNumber,
      })
      .from(feePayments)
      .innerJoin(
        studentFees,
        and(
          eq(feePayments.studentFeeId, studentFees.id),
          eq(studentFees.schoolId, schoolId),
        ),
      )
      .innerJoin(
        students,
        and(
          eq(studentFees.studentId, students.id),
          eq(students.schoolId, schoolId),
        ),
      )
      .innerJoin(
        users,
        and(eq(students.userId, users.id), eq(users.schoolId, schoolId)),
      )
      .innerJoin(
        feeStructures,
        and(
          eq(studentFees.feeStructureId, feeStructures.id),
          eq(feeStructures.schoolId, schoolId),
        ),
      )
      .innerJoin(
        feeCategories,
        and(
          eq(feeStructures.categoryId, feeCategories.id),
          eq(feeCategories.schoolId, schoolId),
        ),
      )
      .innerJoin(
        academicSessions,
        and(
          eq(feeStructures.academicSessionId, academicSessions.id),
          eq(academicSessions.schoolId, schoolId),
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
        invoices,
        and(eq(feePayments.invoiceId, invoices.id), eq(invoices.schoolId, schoolId)),
      )
      .where(eq(feePayments.schoolId, schoolId))
      .orderBy(desc(feePayments.paidAt), desc(feePayments.createdAt)),
  ]);

  const receiptById = new Map(
    transactionRows.map((row) => [row.id, row.receiptNumber]),
  );
  const reversalsByPayment = new Map<string, Array<{ amount: number }>>();

  for (const row of transactionRows) {
    if (
      (row.transactionType === "refund" || row.transactionType === "void") &&
      row.relatedPaymentId
    ) {
      const entries = reversalsByPayment.get(row.relatedPaymentId) ?? [];
      entries.push({ amount: row.amount });
      reversalsByPayment.set(row.relatedPaymentId, entries);
    }
  }

  const transactions: FeeLedgerRow[] = transactionRows.map((row) => ({
    id: row.id,
    receiptNumber: row.receiptNumber,
    transactionType: row.transactionType,
    amount: row.amount,
    method: row.method,
    paidAt: row.paidAt.toISOString(),
    reference: row.reference,
    notes: row.notes,
    studentFeeId: row.studentFeeId,
    studentId: row.studentId,
    studentName: row.studentName,
    admissionNumber: row.admissionNumber,
    className: row.className,
    sectionName: row.sectionName,
    categoryName: row.categoryName,
    structureName: row.structureName,
    academicSessionName: row.academicSessionName,
    invoiceNumber: row.invoiceNumber,
    relatedPaymentId: row.relatedPaymentId,
    relatedReceiptNumber: row.relatedPaymentId
      ? (receiptById.get(row.relatedPaymentId) ?? null)
      : null,
    recordedById: row.recordedById,
    recordedByName: getSnapshotRecordedByName(row.receiptSnapshot),
    reversibleAmount:
      row.transactionType === "payment"
        ? calculateReversibleAmount(
            row.amount,
            reversalsByPayment.get(row.id) ?? [],
          )
        : 0,
  }));

  return {
    fees: feeWorkspace.fees,
    transactions,
  };
}
