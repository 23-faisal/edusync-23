import { z } from "zod";

import { isoDateSchema } from "@/lib/academic/validation";
import type { FeeLedgerRow, StudentFeeRow } from "@/lib/fees/types";
import {
  calculateNetDue,
  getSignedLedgerAmount,
  roundMoney,
} from "@/lib/payments/ledger";
import type {
  FinanceCollectionCategoryRow,
  FinanceCollectionDateRow,
  FinanceOutstandingDueRow,
  FinanceReport,
  FinanceReportFilters,
  FinanceStudentStatement,
  FinanceStudentSummaryRow,
} from "@/lib/reports/types";

const uuidSchema = z.uuid();

export type NormalizedFinanceReportFilters = {
  fromDate: string | null;
  toDate: string | null;
  studentId: string | null;
};

export type BuildFinanceReportInput = {
  fees: StudentFeeRow[];
  transactions: FeeLedgerRow[];
  filters?: FinanceReportFilters;
  today?: string | Date;
};

function normalizeDateValue(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";

  if (!trimmed) {
    return null;
  }

  return isoDateSchema.safeParse(trimmed).success ? trimmed : null;
}

function normalizeStudentId(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";

  return trimmed && uuidSchema.safeParse(trimmed).success ? trimmed : null;
}

export function normalizeFinanceReportFilters(
  filters: FinanceReportFilters = {},
): NormalizedFinanceReportFilters {
  return {
    fromDate: normalizeDateValue(filters.fromDate),
    toDate: normalizeDateValue(filters.toDate),
    studentId: normalizeStudentId(filters.studentId),
  };
}

export function getFinanceReportDateKey(value: string | Date): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return typeof value === "string" ? value : "";
  }

  return date.toISOString().slice(0, 10);
}

function isTransactionInPeriod(
  transaction: FeeLedgerRow,
  fromDate: string | null,
  toDate: string | null,
): boolean {
  if (!fromDate && !toDate) {
    return true;
  }

  const dateKey = getFinanceReportDateKey(transaction.paidAt);

  if (fromDate && dateKey < fromDate) {
    return false;
  }

  if (toDate && dateKey > toDate) {
    return false;
  }

  return true;
}

function sumRounded(values: number[]): number {
  return roundMoney(values.reduce((total, value) => total + value, 0));
}

function buildCollectionsByCategory(
  transactions: FeeLedgerRow[],
): FinanceCollectionCategoryRow[] {
  const grouped = new Map<
    string,
    {
      grossPayments: number;
      reversals: number;
      netCollected: number;
      transactionCount: number;
    }
  >();

  for (const transaction of transactions) {
    const current = grouped.get(transaction.categoryName) ?? {
      grossPayments: 0,
      reversals: 0,
      netCollected: 0,
      transactionCount: 0,
    };
    const amount = Math.abs(transaction.amount);
    const net = getSignedLedgerAmount(transaction);

    if (transaction.transactionType === "payment") {
      current.grossPayments = roundMoney(current.grossPayments + amount);
    } else {
      current.reversals = roundMoney(current.reversals + amount);
    }

    current.netCollected = roundMoney(current.netCollected + net);
    current.transactionCount += 1;
    grouped.set(transaction.categoryName, current);
  }

  return [...grouped.entries()]
    .map(([categoryName, values]) => ({
      categoryName,
      ...values,
    }))
    .sort((a, b) => a.categoryName.localeCompare(b.categoryName));
}

function buildCollectionsByDate(
  transactions: FeeLedgerRow[],
): FinanceCollectionDateRow[] {
  const grouped = new Map<
    string,
    {
      grossPayments: number;
      reversals: number;
      netCollected: number;
      transactionCount: number;
    }
  >();

  for (const transaction of transactions) {
    const date = getFinanceReportDateKey(transaction.paidAt);
    const current = grouped.get(date) ?? {
      grossPayments: 0,
      reversals: 0,
      netCollected: 0,
      transactionCount: 0,
    };
    const amount = Math.abs(transaction.amount);
    const net = getSignedLedgerAmount(transaction);

    if (transaction.transactionType === "payment") {
      current.grossPayments = roundMoney(current.grossPayments + amount);
    } else {
      current.reversals = roundMoney(current.reversals + amount);
    }

    current.netCollected = roundMoney(current.netCollected + net);
    current.transactionCount += 1;
    grouped.set(date, current);
  }

  return [...grouped.entries()]
    .map(([date, values]) => ({
      date,
      ...values,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function buildOutstandingDues(
  fees: StudentFeeRow[],
  todayDate: string,
): FinanceOutstandingDueRow[] {
  return fees
    .filter((fee) => fee.status !== "waived" && fee.balance > 0)
    .map((fee) => ({
      studentFeeId: fee.id,
      studentId: fee.studentId,
      studentName: fee.studentName,
      admissionNumber: fee.admissionNumber,
      className: fee.className,
      sectionName: fee.sectionName,
      categoryName: fee.categoryName,
      structureName: fee.structureName,
      academicSessionName: fee.academicSessionName,
      invoiceNumber: fee.invoiceNumber,
      dueDate: fee.dueDate,
      netDue: fee.netDue,
      paidAmount: fee.paidAmount,
      balance: fee.balance,
      status: fee.status,
      isOverdue: Boolean(fee.dueDate && fee.dueDate < todayDate),
    }))
    .sort((a, b) => {
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }

      if (a.dueDate && !b.dueDate) {
        return -1;
      }

      if (!a.dueDate && b.dueDate) {
        return 1;
      }

      return a.studentName.localeCompare(b.studentName);
    });
}

function buildStudentSummaries(
  fees: StudentFeeRow[],
): FinanceStudentSummaryRow[] {
  const grouped = new Map<
    string,
    {
      studentName: string;
      admissionNumber: string;
      className: string | null;
      sectionName: string | null;
      feeCount: number;
      netDue: number;
      paidAmount: number;
      balance: number;
    }
  >();

  for (const fee of fees) {
    const current = grouped.get(fee.studentId) ?? {
      studentName: fee.studentName,
      admissionNumber: fee.admissionNumber,
      className: fee.className,
      sectionName: fee.sectionName,
      feeCount: 0,
      netDue: 0,
      paidAmount: 0,
      balance: 0,
    };

    current.feeCount += 1;
    current.netDue = roundMoney(current.netDue + fee.netDue);
    current.paidAmount = roundMoney(current.paidAmount + fee.paidAmount);
    current.balance = roundMoney(current.balance + fee.balance);
    grouped.set(fee.studentId, current);
  }

  return [...grouped.entries()]
    .map(([studentId, values]) => ({
      studentId,
      ...values,
    }))
    .sort((a, b) => a.studentName.localeCompare(b.studentName));
}

function buildStudentStatement(
  fees: StudentFeeRow[],
  transactions: FeeLedgerRow[],
  studentId: string | null,
): FinanceStudentStatement | null {
  if (!studentId) {
    return null;
  }

  const studentFees = fees
    .filter((fee) => fee.studentId === studentId)
    .sort((a, b) => {
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }

      return a.structureName.localeCompare(b.structureName);
    });
  const studentTransactions = transactions
    .filter((transaction) => transaction.studentId === studentId)
    .sort((a, b) => {
      const byPaidAt = a.paidAt.localeCompare(b.paidAt);

      return byPaidAt !== 0
        ? byPaidAt
        : a.receiptNumber.localeCompare(b.receiptNumber);
    });
  const firstFee = studentFees[0];
  const firstTransaction = studentTransactions[0];

  if (!firstFee && !firstTransaction) {
    return null;
  }

  const netDue = roundMoney(
    studentFees.reduce(
      (total, fee) =>
        total + (fee.netDue ?? calculateNetDue(fee.amountDue, fee.discount)),
      0,
    ),
  );
  const paidAmount = roundMoney(
    studentFees.reduce((total, fee) => total + fee.paidAmount, 0),
  );
  const balance = roundMoney(
    studentFees.reduce((total, fee) => total + fee.balance, 0),
  );

  return {
    studentId,
    studentName:
      firstFee?.studentName ??
      firstTransaction?.studentName ??
      "Unknown student",
    admissionNumber:
      firstFee?.admissionNumber ??
      firstTransaction?.admissionNumber ??
      "",
    className: firstFee?.className ?? firstTransaction?.className ?? null,
    sectionName:
      firstFee?.sectionName ?? firstTransaction?.sectionName ?? null,
    feeCount: studentFees.length,
    netDue,
    paidAmount,
    balance,
    fees: studentFees,
    transactions: studentTransactions,
  };
}

export function buildFinanceReport({
  fees,
  transactions,
  filters = {},
  today = new Date(),
}: BuildFinanceReportInput): FinanceReport {
  const normalized = normalizeFinanceReportFilters(filters);
  const todayDate =
    typeof today === "string" ? getFinanceReportDateKey(today) : getFinanceReportDateKey(today);
  const periodTransactions = transactions.filter((transaction) =>
    isTransactionInPeriod(
      transaction,
      normalized.fromDate,
      normalized.toDate,
    ),
  );

  const totalNetDue = sumRounded(fees.map((fee) => fee.netDue));
  const totalPaid = sumRounded(fees.map((fee) => fee.paidAmount));
  const outstandingDues = buildOutstandingDues(fees, todayDate);
  const totalOutstanding = sumRounded(
    outstandingDues.map((due) => due.balance),
  );
  const overdueDues = outstandingDues.filter((due) => due.isOverdue);
  const totalOverdue = sumRounded(overdueDues.map((due) => due.balance));
  const periodGrossPayments = sumRounded(
    periodTransactions
      .filter((transaction) => transaction.transactionType === "payment")
      .map((transaction) => transaction.amount),
  );
  const periodReversals = sumRounded(
    periodTransactions
      .filter(
        (transaction) =>
          transaction.transactionType === "refund" ||
          transaction.transactionType === "void",
      )
      .map((transaction) => transaction.amount),
  );
  const periodNetCollected = sumRounded(
    periodTransactions.map((transaction) =>
      getSignedLedgerAmount(transaction),
    ),
  );

  return {
    fromDate: normalized.fromDate,
    toDate: normalized.toDate,
    selectedStudentId: normalized.studentId,
    asOfDate: todayDate,
    summary: {
      totalNetDue,
      totalPaid,
      totalOutstanding,
      totalOverdue,
      overdueFeeCount: overdueDues.length,
      periodGrossPayments,
      periodReversals,
      periodNetCollected,
      periodTransactionCount: periodTransactions.length,
      collectionRate:
        totalNetDue > 0
          ? Math.round((totalPaid / totalNetDue) * 1000) / 10
          : 0,
    },
    collectionsByCategory: buildCollectionsByCategory(periodTransactions),
    collectionsByDate: buildCollectionsByDate(periodTransactions),
    outstandingDues,
    studentSummaries: buildStudentSummaries(fees),
    statement: buildStudentStatement(
      fees,
      transactions,
      normalized.studentId,
    ),
  };
}
