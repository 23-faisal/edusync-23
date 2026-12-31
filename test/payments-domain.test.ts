import { describe, expect, it } from "vitest";

import {
  calculateBalance,
  calculateNetDue,
  calculateNetPaid,
  calculateReversibleAmount,
  deriveInvoiceStatus,
  deriveStudentFeeStatus,
  getSignedLedgerAmount,
  roundMoney,
} from "@/lib/payments/ledger";
import {
  formatPaymentTransactionType,
  formatSignedTransactionAmount,
  getPaymentTransactionBadgeVariant,
} from "@/lib/payments/display";
import {
  recordFeePaymentSchema,
  recordFeeRefundSchema,
  voidFeePaymentSchema,
} from "@/lib/payments/validation";

const PAYMENT_ID = "11111111-1111-4111-8111-111111111111";
const FEE_ID = "22222222-2222-4222-8222-222222222222";

describe("payment ledger domain", () => {
  it("validates payment, refund, and void inputs", () => {
    const payment = recordFeePaymentSchema.safeParse({
      studentFeeId: FEE_ID,
      amount: 500,
      method: "cash",
      paidAt: "2026-12-01T10:00:00.000Z",
      reference: "REF-1",
      notes: "Front desk",
    });
    expect(payment.success).toBe(true);

    expect(
      recordFeePaymentSchema.safeParse({
        studentFeeId: FEE_ID,
        amount: 0,
        method: "cash",
        paidAt: null,
        reference: null,
        notes: null,
      }).success,
    ).toBe(false);
    expect(
      recordFeePaymentSchema.safeParse({
        studentFeeId: FEE_ID,
        amount: 100,
        method: "gold",
        paidAt: null,
        reference: null,
        notes: null,
      }).success,
    ).toBe(false);
    expect(
      recordFeePaymentSchema.safeParse({
        studentFeeId: FEE_ID,
        amount: 100,
        method: "cash",
        paidAt: "not-a-date",
        reference: null,
        notes: null,
      }).success,
    ).toBe(false);

    expect(
      recordFeeRefundSchema.safeParse({
        paymentId: PAYMENT_ID,
        amount: 100,
        method: "bank_transfer",
        paidAt: null,
        reference: null,
        notes: null,
      }).success,
    ).toBe(true);
    expect(
      voidFeePaymentSchema.safeParse({
        paymentId: PAYMENT_ID,
        notes: "Duplicate entry",
      }).success,
    ).toBe(true);
    expect(
      voidFeePaymentSchema.safeParse({
        paymentId: PAYMENT_ID,
        notes: " ",
      }).success,
    ).toBe(false);
  });

  it("computes signed ledger amounts, paid totals, balances, and statuses", () => {
    expect(roundMoney(10.005)).toBe(10.01);
    expect(
      getSignedLedgerAmount({ transactionType: "payment", amount: 500 }),
    ).toBe(500);
    expect(
      getSignedLedgerAmount({ transactionType: "refund", amount: 200 }),
    ).toBe(-200);
    expect(getSignedLedgerAmount({ transactionType: "void", amount: 50 })).toBe(
      -50,
    );
    expect(
      calculateNetPaid([
        { transactionType: "payment", amount: 500 },
        { transactionType: "payment", amount: 300 },
        { transactionType: "refund", amount: 200 },
        { transactionType: "void", amount: 100 },
      ]),
    ).toBe(500);
    expect(calculateNetDue(1200, 200)).toBe(1000);
    expect(calculateBalance(1000, 500)).toBe(500);
    expect(calculateBalance(1000, 1400)).toBe(0);
    expect(calculateReversibleAmount(500, [{ amount: 200 }])).toBe(300);
    expect(calculateReversibleAmount(500, [{ amount: 600 }])).toBe(0);

    expect(deriveStudentFeeStatus(1000, 0)).toBe("pending");
    expect(deriveStudentFeeStatus(1000, 500)).toBe("partial");
    expect(deriveStudentFeeStatus(1000, 1000)).toBe("paid");
    expect(deriveStudentFeeStatus(0, 0)).toBe("waived");
    expect(deriveStudentFeeStatus(1000, 0, true)).toBe("waived");
    expect(deriveInvoiceStatus(1000, 0)).toBe("issued");
    expect(deriveInvoiceStatus(1000, 500)).toBe("partially_paid");
    expect(deriveInvoiceStatus(1000, 1000)).toBe("paid");
    expect(deriveInvoiceStatus(0, 0)).toBe("cancelled");
  });

  it("formats transaction labels, badge variants, and signed amounts", () => {
    expect(formatPaymentTransactionType("payment")).toBe("Payment");
    expect(formatPaymentTransactionType("refund")).toBe("Refund");
    expect(formatPaymentTransactionType("void")).toBe("Void");
    expect(getPaymentTransactionBadgeVariant("payment")).toBe("default");
    expect(getPaymentTransactionBadgeVariant("refund")).toBe("destructive");
    expect(getPaymentTransactionBadgeVariant("void")).toBe("outline");
    expect(formatSignedTransactionAmount(500, "payment")).toBe("$500.00");
    expect(formatSignedTransactionAmount(500, "refund")).toBe("-$500.00");
    expect(formatSignedTransactionAmount(500, "void")).toBe("-$500.00");
  });
});
