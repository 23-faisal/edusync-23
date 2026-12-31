import type {
  FeeTransactionType,
  InvoiceStatus,
  StudentFeeStatus,
} from "@/lib/db/schema";

export type LedgerAmountEntry = {
  transactionType: FeeTransactionType | string;
  amount: number;
};

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getSignedLedgerAmount(entry: LedgerAmountEntry): number {
  if (entry.transactionType === "refund" || entry.transactionType === "void") {
    return -Math.abs(entry.amount);
  }

  return Math.abs(entry.amount);
}

export function calculateNetPaid(entries: LedgerAmountEntry[]): number {
  return roundMoney(
    entries.reduce((total, entry) => total + getSignedLedgerAmount(entry), 0),
  );
}

export function calculateNetDue(amountDue: number, discount: number): number {
  return roundMoney(Math.max(0, amountDue - discount));
}

export function calculateBalance(netDue: number, netPaid: number): number {
  return roundMoney(Math.max(0, netDue - netPaid));
}

export function calculateReversibleAmount(
  paymentAmount: number,
  reversals: Array<{ amount: number }>,
): number {
  const reversed = reversals.reduce((total, entry) => total + entry.amount, 0);

  return roundMoney(Math.max(0, paymentAmount - reversed));
}

export function deriveStudentFeeStatus(
  netDue: number,
  netPaid: number,
  waived = false,
): StudentFeeStatus {
  if (waived || netDue <= 0) {
    return "waived";
  }

  if (netPaid <= 0) {
    return "pending";
  }

  if (netPaid >= netDue) {
    return "paid";
  }

  return "partial";
}

export function deriveInvoiceStatus(
  netDue: number,
  netPaid: number,
): InvoiceStatus {
  if (netDue <= 0) {
    return "cancelled";
  }

  if (netPaid <= 0) {
    return "issued";
  }

  if (netPaid >= netDue) {
    return "paid";
  }

  return "partially_paid";
}
