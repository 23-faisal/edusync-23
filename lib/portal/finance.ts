import { getSignedLedgerAmount, roundMoney } from "@/lib/payments/ledger";
import type {
  PortalFeeRecord,
  PortalPaymentRecord,
} from "@/lib/portal/queries";

export type PortalFinanceFeeRow = PortalFeeRecord & {
  isOverdue: boolean;
};

export type PortalFinancePaymentRow = PortalPaymentRecord & {
  signedAmount: number;
};

export type PortalFinanceSummary = {
  asOfDate: string;
  feeCount: number;
  totalAmountDue: number;
  totalDiscount: number;
  totalNetDue: number;
  totalPaid: number;
  totalBalance: number;
  outstandingFeeCount: number;
  overdueFeeCount: number;
  overdueBalance: number;
  paymentCount: number;
  grossPayments: number;
  totalReversals: number;
  netPayments: number;
};

export type PortalFinanceView = {
  summary: PortalFinanceSummary;
  fees: PortalFinanceFeeRow[];
  payments: PortalFinancePaymentRow[];
};

export function getPortalFinanceDateKey(value: string | Date): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toISOString().slice(0, 10);
}

function sumRounded(values: number[]): number {
  return roundMoney(values.reduce((total, value) => total + value, 0));
}

function isFeeOverdue(
  fee: PortalFeeRecord,
  asOfDate: string,
): boolean {
  return Boolean(
    fee.status !== "waived" &&
      fee.balance > 0 &&
      fee.dueDate &&
      fee.dueDate < asOfDate,
  );
}

export function buildPortalFinanceView({
  fees,
  payments,
  today = new Date(),
}: {
  fees: PortalFeeRecord[];
  payments: PortalPaymentRecord[];
  today?: string | Date;
}): PortalFinanceView {
  const asOfDate = getPortalFinanceDateKey(today);
  const feeRows: PortalFinanceFeeRow[] = fees.map((fee) => ({
    ...fee,
    isOverdue: isFeeOverdue(fee, asOfDate),
  }));
  const paymentRows: PortalFinancePaymentRow[] = payments.map((payment) => ({
    ...payment,
    signedAmount: getSignedLedgerAmount(payment),
  }));
  const overdueRows = feeRows.filter((fee) => fee.isOverdue);

  return {
    summary: {
      asOfDate,
      feeCount: feeRows.length,
      totalAmountDue: sumRounded(feeRows.map((fee) => fee.amountDue)),
      totalDiscount: sumRounded(feeRows.map((fee) => fee.discount)),
      totalNetDue: sumRounded(feeRows.map((fee) => fee.netDue)),
      totalPaid: sumRounded(feeRows.map((fee) => fee.paidAmount)),
      totalBalance: sumRounded(feeRows.map((fee) => fee.balance)),
      outstandingFeeCount: feeRows.filter(
        (fee) => fee.status !== "waived" && fee.balance > 0,
      ).length,
      overdueFeeCount: overdueRows.length,
      overdueBalance: sumRounded(overdueRows.map((fee) => fee.balance)),
      paymentCount: paymentRows.length,
      grossPayments: sumRounded(
        paymentRows
          .filter((payment) => payment.transactionType === "payment")
          .map((payment) => payment.amount),
      ),
      totalReversals: sumRounded(
        paymentRows
          .filter(
            (payment) =>
              payment.transactionType === "refund" ||
              payment.transactionType === "void",
          )
          .map((payment) => payment.amount),
      ),
      netPayments: sumRounded(paymentRows.map((payment) => payment.signedAmount)),
    },
    fees: feeRows,
    payments: paymentRows,
  };
}
