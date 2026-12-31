"use server";

import { randomUUID } from "node:crypto";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import {
  formErrorState,
  formSuccessState,
  getOptionalFormString,
  getFormString,
  isUniqueViolation,
  validationErrorState,
} from "@/lib/academic/action-utils";
import type { AcademicFormState } from "@/lib/academic/action-state";
import { db } from "@/lib/db";
import {
  academicSessions,
  auditLogs,
  classes,
  feeCategories,
  feePayments,
  feeStructures,
  invoices,
  schools,
  sections,
  studentFees,
  students,
  users,
} from "@/lib/db/schema";
import {
  PAYMENTS_GUEST_READ_ONLY_MESSAGE,
  requirePaymentRecorder,
  requireRefundRecorder,
} from "@/lib/payments/access";
import {
  calculateBalance,
  calculateNetDue,
  calculateNetPaid,
  calculateReversibleAmount,
  deriveInvoiceStatus,
  deriveStudentFeeStatus,
  roundMoney,
} from "@/lib/payments/ledger";
import {
  recordFeePaymentSchema,
  recordFeeRefundSchema,
  voidFeePaymentSchema,
} from "@/lib/payments/validation";
import type {
  FeeReceiptSnapshot,
  FeeTransactionType,
} from "@/lib/fees/types";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function revalidatePaymentPaths() {
  revalidatePath("/payments");
  revalidatePath("/student-fees");
  revalidatePath("/fees");
  revalidatePath("/accounts");
  revalidatePath("/student");
  revalidatePath("/parent");
  revalidatePath("/receipts", "layout");
}

function parseRequiredNumber(value: string): number {
  const trimmed = value.trim();

  if (!trimmed) {
    return Number.NaN;
  }

  return Number(trimmed);
}

function createReceiptNumber(paidAt: Date): string {
  const year = paidAt.getUTCFullYear();
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();

  return `RCPT-${year}-${suffix}`;
}

function parseRecordPaymentForm(formData: FormData) {
  return recordFeePaymentSchema.safeParse({
    studentFeeId: getFormString(formData, "studentFeeId"),
    amount: parseRequiredNumber(getFormString(formData, "amount")),
    method: getFormString(formData, "method"),
    paidAt: getOptionalFormString(formData, "paidAt"),
    reference: getOptionalFormString(formData, "reference"),
    notes: getOptionalFormString(formData, "notes"),
  });
}

function parseRecordRefundForm(formData: FormData) {
  return recordFeeRefundSchema.safeParse({
    paymentId: getFormString(formData, "paymentId"),
    amount: parseRequiredNumber(getFormString(formData, "amount")),
    method: getFormString(formData, "method"),
    paidAt: getOptionalFormString(formData, "paidAt"),
    reference: getOptionalFormString(formData, "reference"),
    notes: getOptionalFormString(formData, "notes"),
  });
}

function parseVoidPaymentForm(formData: FormData) {
  return voidFeePaymentSchema.safeParse({
    paymentId: getFormString(formData, "paymentId"),
    notes: getFormString(formData, "notes").trim(),
  });
}

async function loadSchoolForSnapshot(tx: Transaction, schoolId: string) {
  const [school] = await tx
    .select({ id: schools.id, name: schools.name, code: schools.code })
    .from(schools)
    .where(eq(schools.id, schoolId))
    .limit(1);

  return school ?? null;
}

async function loadFeeForLedger(
  tx: Transaction,
  schoolId: string,
  studentFeeId: string,
) {
  const [fee] = await tx
    .select({
      id: studentFees.id,
      studentId: studentFees.studentId,
      amountDue: studentFees.amountDue,
      discount: studentFees.discount,
      dueDate: studentFees.dueDate,
      status: studentFees.status,
      studentName: users.name,
      admissionNumber: students.admissionNumber,
      className: classes.name,
      sectionName: sections.name,
      categoryName: feeCategories.name,
      structureName: feeStructures.name,
      academicSessionName: academicSessions.name,
      invoiceId: invoices.id,
      invoiceNumber: invoices.invoiceNumber,
    })
    .from(studentFees)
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
      and(eq(students.sectionId, sections.id), eq(sections.schoolId, schoolId)),
    )
    .leftJoin(
      invoices,
      and(
        eq(invoices.studentFeeId, studentFees.id),
        eq(invoices.schoolId, schoolId),
      ),
    )
    .where(
      and(
        eq(studentFees.id, studentFeeId),
        eq(studentFees.schoolId, schoolId),
      ),
    )
    .limit(1);

  return fee ?? null;
}

async function loadPaymentTransaction(
  tx: Transaction,
  schoolId: string,
  paymentId: string,
) {
  const [payment] = await tx
    .select({
      id: feePayments.id,
      studentFeeId: feePayments.studentFeeId,
      invoiceId: feePayments.invoiceId,
      transactionType: feePayments.transactionType,
      relatedPaymentId: feePayments.relatedPaymentId,
      receiptNumber: feePayments.receiptNumber,
      amount: feePayments.amount,
      method: feePayments.method,
      paidAt: feePayments.paidAt,
      reference: feePayments.reference,
      notes: feePayments.notes,
    })
    .from(feePayments)
    .where(
      and(
        eq(feePayments.id, paymentId),
        eq(feePayments.schoolId, schoolId),
      ),
    )
    .limit(1);

  return payment ?? null;
}

async function loadLedgerEntries(
  tx: Transaction,
  schoolId: string,
  studentFeeId: string,
) {
  return tx
    .select({
      id: feePayments.id,
      transactionType: feePayments.transactionType,
      amount: feePayments.amount,
      relatedPaymentId: feePayments.relatedPaymentId,
      receiptNumber: feePayments.receiptNumber,
    })
    .from(feePayments)
    .where(
      and(
        eq(feePayments.schoolId, schoolId),
        eq(feePayments.studentFeeId, studentFeeId),
      ),
    );
}

type LedgerFee = NonNullable<Awaited<ReturnType<typeof loadFeeForLedger>>>;
type SnapshotSchool = NonNullable<
  Awaited<ReturnType<typeof loadSchoolForSnapshot>>
>;

function buildReceiptSnapshot(input: {
  actor: {
    id: string;
    role: string;
    name?: string | null;
    username?: string | null;
    email?: string | null;
  };
  school: SnapshotSchool;
  fee: LedgerFee;
  receiptNumber: string;
  transactionType: FeeTransactionType;
  amount: number;
  method: FeeReceiptSnapshot["method"];
  paidAt: Date;
  reference: string | null;
  notes: string | null;
  relatedPaymentId: string | null;
  relatedReceiptNumber: string | null;
  balanceAfter: number;
  feeStatusAfter: string;
  invoiceStatusAfter: string;
}): FeeReceiptSnapshot {
  return {
    receiptNumber: input.receiptNumber,
    transactionType: input.transactionType,
    schoolId: input.school.id,
    schoolName: input.school.name,
    schoolCode: input.school.code,
    studentId: input.fee.studentId,
    studentName: input.fee.studentName,
    admissionNumber: input.fee.admissionNumber,
    className: input.fee.className,
    sectionName: input.fee.sectionName,
    studentFeeId: input.fee.id,
    categoryName: input.fee.categoryName,
    structureName: input.fee.structureName,
    academicSessionName: input.fee.academicSessionName,
    feeAmountDue: input.fee.amountDue,
    feeDiscount: input.fee.discount,
    netDue: calculateNetDue(input.fee.amountDue, input.fee.discount),
    dueDate: input.fee.dueDate,
    invoiceNumber: input.fee.invoiceNumber,
    amount: input.amount,
    method: input.method,
    paidAt: input.paidAt.toISOString(),
    reference: input.reference,
    notes: input.notes,
    recordedBy: {
      id: input.actor.id,
      name:
        input.actor.name ??
        input.actor.username ??
        input.actor.email ??
        null,
      role: input.actor.role,
    },
    relatedPaymentId: input.relatedPaymentId,
    relatedReceiptNumber: input.relatedReceiptNumber,
    balanceAfter: input.balanceAfter,
    feeStatusAfter: input.feeStatusAfter,
    invoiceStatusAfter: input.invoiceStatusAfter,
  };
}

export async function recordFeePaymentAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requirePaymentRecorder();

  if (!actor) {
    return formErrorState(PAYMENTS_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = parseRecordPaymentForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const input = parsed.data;
  const { schoolId } = actor;
  const paidAt = input.paidAt ? new Date(input.paidAt) : new Date();

  if (Number.isNaN(paidAt.getTime())) {
    return formErrorState("Enter a valid payment date and time.", {
      paidAt: "Enter a valid payment date and time.",
    });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const school = await loadSchoolForSnapshot(tx, schoolId);

      if (!school) {
        return formErrorState("The active school no longer exists.");
      }

      const fee = await loadFeeForLedger(tx, schoolId, input.studentFeeId);

      if (!fee) {
        return formErrorState(
          "The selected student fee no longer exists in the active school.",
          {
            studentFeeId:
              "Select an active student fee from the active school.",
          },
        );
      }

      const netDue = calculateNetDue(fee.amountDue, fee.discount);

      if (fee.status === "waived" || netDue <= 0) {
        return formErrorState(
          "This student fee is waived and cannot accept payments.",
          {
            studentFeeId: "Select a student fee with an outstanding balance.",
          },
        );
      }

      const entries = await loadLedgerEntries(tx, schoolId, fee.id);
      const netPaidBefore = calculateNetPaid(entries);
      const balanceBefore = calculateBalance(netDue, netPaidBefore);

      if (balanceBefore <= 0) {
        return formErrorState("This student fee is already fully paid.", {
          studentFeeId: "Select a student fee with an outstanding balance.",
        });
      }

      const amount = roundMoney(input.amount);

      if (amount > balanceBefore) {
        return formErrorState(
          `Payment amount cannot exceed the outstanding balance of ${balanceBefore.toFixed(2)}.`,
          {
            amount: `Payment amount cannot exceed ${balanceBefore.toFixed(2)}.`,
          },
        );
      }

      const netPaidAfter = roundMoney(netPaidBefore + amount);
      const balanceAfter = calculateBalance(netDue, netPaidAfter);
      const feeStatusAfter = deriveStudentFeeStatus(netDue, netPaidAfter);
      const invoiceStatusAfter = deriveInvoiceStatus(netDue, netPaidAfter);
      const receiptNumber = createReceiptNumber(paidAt);
      const receiptSnapshot = buildReceiptSnapshot({
        actor,
        school,
        fee,
        receiptNumber,
        transactionType: "payment",
        amount,
        method: input.method,
        paidAt,
        reference: input.reference,
        notes: input.notes,
        relatedPaymentId: null,
        relatedReceiptNumber: null,
        balanceAfter,
        feeStatusAfter,
        invoiceStatusAfter,
      });

      const [created] = await tx
        .insert(feePayments)
        .values({
          schoolId,
          studentFeeId: fee.id,
          invoiceId: fee.invoiceId,
          transactionType: "payment",
          relatedPaymentId: null,
          receiptNumber,
          receiptSnapshot,
          amount,
          method: input.method,
          paidAt,
          reference: input.reference,
          notes: input.notes,
          recordedById: actor.id,
        })
        .returning({
          id: feePayments.id,
          receiptNumber: feePayments.receiptNumber,
        });

      await tx
        .update(studentFees)
        .set({
          status: feeStatusAfter,
          updatedAt: new Date(),
        })
        .where(
          and(eq(studentFees.id, fee.id), eq(studentFees.schoolId, schoolId)),
        );

      if (fee.invoiceId) {
        await tx
          .update(invoices)
          .set({
            amount: netDue,
            status: invoiceStatusAfter,
            paidAt: invoiceStatusAfter === "paid" ? paidAt : null,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(invoices.id, fee.invoiceId),
              eq(invoices.schoolId, schoolId),
            ),
          );
      }

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "fee_payment.recorded",
        entityType: "fee_payment",
        entityId: created.id,
        metadata: {
          receiptNumber: created.receiptNumber,
          studentFeeId: fee.id,
          studentId: fee.studentId,
          amount,
          method: input.method,
          paidAt: paidAt.toISOString(),
          reference: input.reference,
          balanceBefore,
          balanceAfter,
          feeStatusAfter,
          invoiceStatusAfter,
        },
      });

      return formSuccessState(
        `Payment recorded. Receipt ${created.receiptNumber}.`,
      );
    });

    if (result.status === "success") {
      revalidatePaymentPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "Unable to record the payment because the generated receipt number was not unique. Please try again.",
      );
    }

    console.error("Failed to record fee payment:", error);
    return formErrorState("Unable to record the fee payment. Please try again.");
  }
}

export async function recordFeeRefundAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireRefundRecorder();

  if (!actor) {
    return formErrorState(PAYMENTS_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = parseRecordRefundForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const input = parsed.data;
  const { schoolId } = actor;
  const paidAt = input.paidAt ? new Date(input.paidAt) : new Date();

  if (Number.isNaN(paidAt.getTime())) {
    return formErrorState("Enter a valid refund date and time.", {
      paidAt: "Enter a valid refund date and time.",
    });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const school = await loadSchoolForSnapshot(tx, schoolId);

      if (!school) {
        return formErrorState("The active school no longer exists.");
      }

      const original = await loadPaymentTransaction(
        tx,
        schoolId,
        input.paymentId,
      );

      if (!original) {
        return formErrorState(
          "The selected payment transaction no longer exists in the active school.",
          { paymentId: "Select a payment transaction from the active school." },
        );
      }

      if (original.transactionType !== "payment") {
        return formErrorState(
          "Only original payment transactions can be refunded.",
          { paymentId: "Select an original payment transaction." },
        );
      }

      const fee = await loadFeeForLedger(tx, schoolId, original.studentFeeId);

      if (!fee) {
        return formErrorState(
          "The student fee for this payment no longer exists in the active school.",
          { paymentId: "Select a payment transaction from the active school." },
        );
      }

      const entries = await loadLedgerEntries(tx, schoolId, fee.id);
      const reversals = entries.filter(
        (entry) =>
          entry.relatedPaymentId === original.id &&
          (entry.transactionType === "refund" ||
            entry.transactionType === "void"),
      );
      const reversibleAmount = calculateReversibleAmount(
        original.amount,
        reversals,
      );

      if (reversibleAmount <= 0) {
        return formErrorState(
          "This payment transaction has already been fully refunded or voided.",
          { paymentId: "Select a payment with a refundable balance." },
        );
      }

      const amount = roundMoney(input.amount);

      if (amount > reversibleAmount) {
        return formErrorState(
          `Refund amount cannot exceed the remaining refundable amount of ${reversibleAmount.toFixed(2)}.`,
          {
            amount: `Refund amount cannot exceed ${reversibleAmount.toFixed(2)}.`,
          },
        );
      }

      const netDue = calculateNetDue(fee.amountDue, fee.discount);
      const netPaidBefore = calculateNetPaid(entries);
      const netPaidAfter = roundMoney(netPaidBefore - amount);

      if (netPaidAfter < 0) {
        return formErrorState(
          "Refund amount cannot exceed the fee's recorded net paid amount.",
          { amount: "Enter a smaller refund amount." },
        );
      }

      const balanceAfter = calculateBalance(netDue, netPaidAfter);
      const feeStatusAfter = deriveStudentFeeStatus(
        netDue,
        netPaidAfter,
        fee.status === "waived" && netDue <= 0,
      );
      const invoiceStatusAfter = deriveInvoiceStatus(netDue, netPaidAfter);
      const receiptNumber = createReceiptNumber(paidAt);
      const receiptSnapshot = buildReceiptSnapshot({
        actor,
        school,
        fee,
        receiptNumber,
        transactionType: "refund",
        amount,
        method: input.method,
        paidAt,
        reference: input.reference,
        notes: input.notes,
        relatedPaymentId: original.id,
        relatedReceiptNumber: original.receiptNumber,
        balanceAfter,
        feeStatusAfter,
        invoiceStatusAfter,
      });

      const [created] = await tx
        .insert(feePayments)
        .values({
          schoolId,
          studentFeeId: fee.id,
          invoiceId: original.invoiceId ?? fee.invoiceId,
          transactionType: "refund",
          relatedPaymentId: original.id,
          receiptNumber,
          receiptSnapshot,
          amount,
          method: input.method,
          paidAt,
          reference: input.reference,
          notes: input.notes,
          recordedById: actor.id,
        })
        .returning({
          id: feePayments.id,
          receiptNumber: feePayments.receiptNumber,
        });

      await tx
        .update(studentFees)
        .set({
          status: feeStatusAfter,
          updatedAt: new Date(),
        })
        .where(
          and(eq(studentFees.id, fee.id), eq(studentFees.schoolId, schoolId)),
        );

      if (fee.invoiceId) {
        await tx
          .update(invoices)
          .set({
            amount: netDue,
            status: invoiceStatusAfter,
            paidAt: invoiceStatusAfter === "paid" ? paidAt : null,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(invoices.id, fee.invoiceId),
              eq(invoices.schoolId, schoolId),
            ),
          );
      }

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "fee_refund.recorded",
        entityType: "fee_payment",
        entityId: created.id,
        metadata: {
          receiptNumber: created.receiptNumber,
          relatedPaymentId: original.id,
          relatedReceiptNumber: original.receiptNumber,
          studentFeeId: fee.id,
          studentId: fee.studentId,
          amount,
          method: input.method,
          paidAt: paidAt.toISOString(),
          reference: input.reference,
          balanceBefore: calculateBalance(netDue, netPaidBefore),
          balanceAfter,
          feeStatusAfter,
          invoiceStatusAfter,
        },
      });

      return formSuccessState(
        `Refund recorded. Receipt ${created.receiptNumber}.`,
      );
    });

    if (result.status === "success") {
      revalidatePaymentPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "Unable to record the refund because the generated receipt number was not unique. Please try again.",
      );
    }

    console.error("Failed to record fee refund:", error);
    return formErrorState("Unable to record the fee refund. Please try again.");
  }
}

export async function voidFeePaymentAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireRefundRecorder();

  if (!actor) {
    return formErrorState(PAYMENTS_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = parseVoidPaymentForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const input = parsed.data;
  const { schoolId } = actor;
  const paidAt = new Date();

  try {
    const result = await db.transaction(async (tx) => {
      const school = await loadSchoolForSnapshot(tx, schoolId);

      if (!school) {
        return formErrorState("The active school no longer exists.");
      }

      const original = await loadPaymentTransaction(
        tx,
        schoolId,
        input.paymentId,
      );

      if (!original) {
        return formErrorState(
          "The selected payment transaction no longer exists in the active school.",
          { paymentId: "Select a payment transaction from the active school." },
        );
      }

      if (original.transactionType !== "payment") {
        return formErrorState(
          "Only original payment transactions can be voided.",
          { paymentId: "Select an original payment transaction." },
        );
      }

      const fee = await loadFeeForLedger(tx, schoolId, original.studentFeeId);

      if (!fee) {
        return formErrorState(
          "The student fee for this payment no longer exists in the active school.",
          { paymentId: "Select a payment transaction from the active school." },
        );
      }

      const entries = await loadLedgerEntries(tx, schoolId, fee.id);
      const reversals = entries.filter(
        (entry) =>
          entry.relatedPaymentId === original.id &&
          (entry.transactionType === "refund" ||
            entry.transactionType === "void"),
      );

      if (reversals.length > 0) {
        return formErrorState(
          "This payment already has refund or void transactions. Record a refund for any remaining refundable amount instead.",
          { paymentId: "Select a payment without previous refunds or voids." },
        );
      }

      const netDue = calculateNetDue(fee.amountDue, fee.discount);
      const netPaidBefore = calculateNetPaid(entries);
      const amount = roundMoney(original.amount);
      const netPaidAfter = roundMoney(netPaidBefore - amount);

      if (netPaidAfter < 0) {
        return formErrorState(
          "Void amount cannot exceed the fee's recorded net paid amount.",
        );
      }

      const balanceAfter = calculateBalance(netDue, netPaidAfter);
      const feeStatusAfter = deriveStudentFeeStatus(
        netDue,
        netPaidAfter,
        fee.status === "waived" && netDue <= 0,
      );
      const invoiceStatusAfter = deriveInvoiceStatus(netDue, netPaidAfter);
      const receiptNumber = createReceiptNumber(paidAt);
      const receiptSnapshot = buildReceiptSnapshot({
        actor,
        school,
        fee,
        receiptNumber,
        transactionType: "void",
        amount,
        method: original.method,
        paidAt,
        reference: original.reference,
        notes: input.notes,
        relatedPaymentId: original.id,
        relatedReceiptNumber: original.receiptNumber,
        balanceAfter,
        feeStatusAfter,
        invoiceStatusAfter,
      });

      const [created] = await tx
        .insert(feePayments)
        .values({
          schoolId,
          studentFeeId: fee.id,
          invoiceId: original.invoiceId ?? fee.invoiceId,
          transactionType: "void",
          relatedPaymentId: original.id,
          receiptNumber,
          receiptSnapshot,
          amount,
          method: original.method,
          paidAt,
          reference: original.reference,
          notes: input.notes,
          recordedById: actor.id,
        })
        .returning({
          id: feePayments.id,
          receiptNumber: feePayments.receiptNumber,
        });

      await tx
        .update(studentFees)
        .set({
          status: feeStatusAfter,
          updatedAt: new Date(),
        })
        .where(
          and(eq(studentFees.id, fee.id), eq(studentFees.schoolId, schoolId)),
        );

      if (fee.invoiceId) {
        await tx
          .update(invoices)
          .set({
            amount: netDue,
            status: invoiceStatusAfter,
            paidAt: invoiceStatusAfter === "paid" ? paidAt : null,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(invoices.id, fee.invoiceId),
              eq(invoices.schoolId, schoolId),
            ),
          );
      }

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "fee_void.recorded",
        entityType: "fee_payment",
        entityId: created.id,
        metadata: {
          receiptNumber: created.receiptNumber,
          relatedPaymentId: original.id,
          relatedReceiptNumber: original.receiptNumber,
          studentFeeId: fee.id,
          studentId: fee.studentId,
          amount,
          reason: input.notes,
          paidAt: paidAt.toISOString(),
          balanceBefore: calculateBalance(netDue, netPaidBefore),
          balanceAfter,
          feeStatusAfter,
          invoiceStatusAfter,
        },
      });

      return formSuccessState(
        `Payment voided. Receipt ${created.receiptNumber}.`,
      );
    });

    if (result.status === "success") {
      revalidatePaymentPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "Unable to void the payment because a matching transaction already exists. Please refresh and try again.",
      );
    }

    console.error("Failed to void fee payment:", error);
    return formErrorState("Unable to void the fee payment. Please try again.");
  }
}
