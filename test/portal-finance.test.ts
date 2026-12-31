import { describe, expect, it } from "vitest";

import {
  buildPortalFinanceView,
  getPortalFinanceDateKey,
} from "@/lib/portal/finance";
import type {
  PortalFeeRecord,
  PortalPaymentRecord,
} from "@/lib/portal/queries";

const fees: PortalFeeRecord[] = [
  {
    id: "fee-overdue",
    categoryName: "Monthly Fee",
    structureName: "Grade 1 Monthly Tuition",
    academicSessionName: "2026-2027",
    amountDue: 1200,
    discount: 200,
    netDue: 1000,
    paidAmount: 500,
    balance: 500,
    dueDate: "2026-01-10",
    status: "partial",
  },
  {
    id: "fee-upcoming",
    categoryName: "Cultural Fee",
    structureName: "Cultural Activity",
    academicSessionName: "2026-2027",
    amountDue: 300,
    discount: 0,
    netDue: 300,
    paidAmount: 150,
    balance: 150,
    dueDate: "2026-02-10",
    status: "partial",
  },
  {
    id: "fee-paid",
    categoryName: "Admission Fee",
    structureName: "Admission",
    academicSessionName: "2026-2027",
    amountDue: 200,
    discount: 0,
    netDue: 200,
    paidAmount: 200,
    balance: 0,
    dueDate: "2026-01-01",
    status: "paid",
  },
  {
    id: "fee-waived",
    categoryName: "Other Fee",
    structureName: "Waived Activity",
    academicSessionName: "2026-2027",
    amountDue: 500,
    discount: 500,
    netDue: 0,
    paidAmount: 0,
    balance: 0,
    dueDate: "2025-12-01",
    status: "waived",
  },
];

const payments: PortalPaymentRecord[] = [
  {
    id: "pay-1",
    receiptNumber: "RCPT-2026-0001",
    transactionType: "payment",
    relatedPaymentId: null,
    amount: 600,
    method: "cash",
    paidAt: "2026-01-05T10:00:00.000Z",
    reference: "REF-1",
    notes: null,
    studentFeeId: "fee-overdue",
    categoryName: "Monthly Fee",
    structureName: "Grade 1 Monthly Tuition",
  },
  {
    id: "pay-2",
    receiptNumber: "RCPT-2026-0002",
    transactionType: "payment",
    relatedPaymentId: null,
    amount: 300,
    method: "card",
    paidAt: "2026-01-06T10:00:00.000Z",
    reference: null,
    notes: null,
    studentFeeId: "fee-upcoming",
    categoryName: "Cultural Fee",
    structureName: "Cultural Activity",
  },
  {
    id: "refund-1",
    receiptNumber: "RCPT-2026-0003",
    transactionType: "refund",
    relatedPaymentId: "pay-1",
    amount: 40,
    method: "cash",
    paidAt: "2026-01-07T10:00:00.000Z",
    reference: null,
    notes: "Partial refund",
    studentFeeId: "fee-overdue",
    categoryName: "Monthly Fee",
    structureName: "Grade 1 Monthly Tuition",
  },
  {
    id: "void-1",
    receiptNumber: "RCPT-2026-0004",
    transactionType: "void",
    relatedPaymentId: "pay-2",
    amount: 10,
    method: "card",
    paidAt: "2026-01-08T10:00:00.000Z",
    reference: null,
    notes: "Voided entry",
    studentFeeId: "fee-upcoming",
    categoryName: "Cultural Fee",
    structureName: "Cultural Activity",
  },
];

describe("portal finance view", () => {
  it("derives deterministic date keys for fees and ledger entries", () => {
    expect(getPortalFinanceDateKey("2026-01-31T23:30:00.000Z")).toBe(
      "2026-01-31",
    );
    expect(getPortalFinanceDateKey("2026-01-31")).toBe("2026-01-31");
    expect(getPortalFinanceDateKey(new Date("2026-01-31T10:00:00.000Z"))).toBe(
      "2026-01-31",
    );
    expect(getPortalFinanceDateKey("not-a-date")).toBe("");
  });

  it("summarizes fees, discounts, overdue dues, and net ledger payments", () => {
    const view = buildPortalFinanceView({
      fees,
      payments,
      today: "2026-01-31",
    });

    expect(view.summary).toEqual({
      asOfDate: "2026-01-31",
      feeCount: 4,
      totalAmountDue: 2200,
      totalDiscount: 700,
      totalNetDue: 1500,
      totalPaid: 850,
      totalBalance: 650,
      outstandingFeeCount: 2,
      overdueFeeCount: 1,
      overdueBalance: 500,
      paymentCount: 4,
      grossPayments: 900,
      totalReversals: 50,
      netPayments: 850,
    });
    expect(
      view.fees.map((fee) => ({
        id: fee.id,
        isOverdue: fee.isOverdue,
      })),
    ).toEqual([
      { id: "fee-overdue", isOverdue: true },
      { id: "fee-upcoming", isOverdue: false },
      { id: "fee-paid", isOverdue: false },
      { id: "fee-waived", isOverdue: false },
    ]);
    expect(
      view.payments.map((payment) => ({
        id: payment.id,
        signedAmount: payment.signedAmount,
      })),
    ).toEqual([
      { id: "pay-1", signedAmount: 600 },
      { id: "pay-2", signedAmount: 300 },
      { id: "refund-1", signedAmount: -40 },
      { id: "void-1", signedAmount: -10 },
    ]);
  });

  it("supports Date inputs and empty portal finance records", () => {
    const view = buildPortalFinanceView({
      fees: [],
      payments: [],
      today: new Date("2026-02-15T00:00:00.000Z"),
    });

    expect(view.summary).toEqual({
      asOfDate: "2026-02-15",
      feeCount: 0,
      totalAmountDue: 0,
      totalDiscount: 0,
      totalNetDue: 0,
      totalPaid: 0,
      totalBalance: 0,
      outstandingFeeCount: 0,
      overdueFeeCount: 0,
      overdueBalance: 0,
      paymentCount: 0,
      grossPayments: 0,
      totalReversals: 0,
      netPayments: 0,
    });
    expect(view.fees).toEqual([]);
    expect(view.payments).toEqual([]);
  });

  it("treats a fee due today as current rather than overdue", () => {
    const view = buildPortalFinanceView({
      fees: [
        {
          ...fees[0]!,
          dueDate: "2026-01-31",
        },
      ],
      payments: [],
      today: "2026-01-31",
    });

    expect(view.fees[0]?.isOverdue).toBe(false);
    expect(view.summary.overdueFeeCount).toBe(0);
    expect(view.summary.overdueBalance).toBe(0);
  });
});
