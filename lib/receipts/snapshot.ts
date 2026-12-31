import type { FeeReceiptSnapshot } from "@/lib/fees/types";

const RECEIPT_TRANSACTION_TYPES = new Set([
  "payment",
  "refund",
  "void",
]);

export function parseFeeReceiptSnapshot(
  value: unknown,
): FeeReceiptSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;

  if (
    typeof record.receiptNumber !== "string" ||
    record.receiptNumber.length === 0 ||
    typeof record.transactionType !== "string" ||
    !RECEIPT_TRANSACTION_TYPES.has(record.transactionType) ||
    typeof record.schoolId !== "string" ||
    typeof record.schoolName !== "string" ||
    typeof record.schoolCode !== "string" ||
    typeof record.studentId !== "string" ||
    typeof record.studentName !== "string" ||
    typeof record.admissionNumber !== "string" ||
    typeof record.studentFeeId !== "string" ||
    typeof record.categoryName !== "string" ||
    typeof record.structureName !== "string" ||
    typeof record.academicSessionName !== "string" ||
    typeof record.feeAmountDue !== "number" ||
    typeof record.feeDiscount !== "number" ||
    typeof record.netDue !== "number" ||
    typeof record.amount !== "number" ||
    typeof record.method !== "string" ||
    typeof record.paidAt !== "string" ||
    typeof record.balanceAfter !== "number"
  ) {
    return null;
  }

  return record as unknown as FeeReceiptSnapshot;
}
