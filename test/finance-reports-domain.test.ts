import { describe, expect, it } from "vitest";

import type { FeeLedgerRow, StudentFeeRow } from "@/lib/fees/types";
import {
  buildFinanceReport,
  getFinanceReportDateKey,
  normalizeFinanceReportFilters,
} from "@/lib/reports/domain";

const SARA_ID = "22222222-2222-4222-8222-222222222222";
const ALI_ID = "33333333-3333-4333-8333-333333333333";
const FEE_ONE_ID = "44444444-4444-4444-8444-444444444444";
const FEE_TWO_ID = "55555555-5555-4555-8555-555555555555";
const FEE_THREE_ID = "66666666-6666-4666-8666-666666666666";
const FEE_WAIVED_ID = "77777777-7777-4777-8777-777777777777";
const PAYMENT_ONE_ID = "88888888-8888-4888-8888-888888888888";
const PAYMENT_TWO_ID = "99999999-9999-4999-8999-999999999999";
const PAYMENT_THREE_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const REFUND_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const fees: StudentFeeRow[] = [
  {
    id: FEE_ONE_ID,
    studentId: SARA_ID,
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    classId: null,
    className: "Grade 1",
    sectionName: "A",
    feeStructureId: "structure-1",
    structureName: "Grade 1 Monthly Tuition",
    categoryName: "Monthly Fee",
    frequency: "monthly",
    academicSessionName: "2026-2027",
    amountDue: 1200,
    discount: 200,
    netDue: 1000,
    paidAmount: 500,
    balance: 500,
    dueDate: "2026-10-10",
    status: "partial",
    invoiceNumber: "INV-2026-0001",
  },
  {
    id: FEE_TWO_ID,
    studentId: SARA_ID,
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    classId: null,
    className: "Grade 1",
    sectionName: "A",
    feeStructureId: "structure-2",
    structureName: "Cultural Activity",
    categoryName: "Cultural Fee",
    frequency: "one_time",
    academicSessionName: "2026-2027",
    amountDue: 300,
    discount: 0,
    netDue: 300,
    paidAmount: 300,
    balance: 0,
    dueDate: "2026-12-01",
    status: "paid",
    invoiceNumber: "INV-2026-0002",
  },
  {
    id: FEE_THREE_ID,
    studentId: ALI_ID,
    studentName: "Ali Khan",
    admissionNumber: "ADM-2026-0002",
    classId: null,
    className: "Grade 1",
    sectionName: "B",
    feeStructureId: "structure-1",
    structureName: "Grade 1 Monthly Tuition",
    categoryName: "Monthly Fee",
    frequency: "monthly",
    academicSessionName: "2026-2027",
    amountDue: 1200,
    discount: 0,
    netDue: 1200,
    paidAmount: 200,
    balance: 1000,
    dueDate: "2027-01-15",
    status: "partial",
    invoiceNumber: "INV-2026-0003",
  },
  {
    id: FEE_WAIVED_ID,
    studentId: ALI_ID,
    studentName: "Ali Khan",
    admissionNumber: "ADM-2026-0002",
    classId: null,
    className: "Grade 1",
    sectionName: "B",
    feeStructureId: "structure-3",
    structureName: "Admission Fee",
    categoryName: "Admission Fee",
    frequency: "one_time",
    academicSessionName: "2026-2027",
    amountDue: 500,
    discount: 500,
    netDue: 0,
    paidAmount: 0,
    balance: 0,
    dueDate: "2026-09-01",
    status: "waived",
    invoiceNumber: "INV-2026-0004",
  },
];

const transactions: FeeLedgerRow[] = [
  {
    id: PAYMENT_THREE_ID,
    receiptNumber: "RCPT-2026-CCC",
    transactionType: "payment",
    amount: 200,
    method: "cash",
    paidAt: "2026-12-01T09:00:00.000Z",
    reference: null,
    notes: null,
    studentFeeId: FEE_THREE_ID,
    studentId: ALI_ID,
    studentName: "Ali Khan",
    admissionNumber: "ADM-2026-0002",
    className: "Grade 1",
    sectionName: "B",
    categoryName: "Monthly Fee",
    structureName: "Grade 1 Monthly Tuition",
    academicSessionName: "2026-2027",
    invoiceNumber: "INV-2026-0003",
    relatedPaymentId: null,
    relatedReceiptNumber: null,
    recordedById: null,
    recordedByName: "Amina Accounts",
    reversibleAmount: 200,
  },
  {
    id: PAYMENT_TWO_ID,
    receiptNumber: "RCPT-2026-BBB",
    transactionType: "payment",
    amount: 300,
    method: "bank_transfer",
    paidAt: "2026-11-15T10:00:00.000Z",
    reference: "REF-2",
    notes: null,
    studentFeeId: FEE_TWO_ID,
    studentId: SARA_ID,
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    className: "Grade 1",
    sectionName: "A",
    categoryName: "Cultural Fee",
    structureName: "Cultural Activity",
    academicSessionName: "2026-2027",
    invoiceNumber: "INV-2026-0002",
    relatedPaymentId: null,
    relatedReceiptNumber: null,
    recordedById: null,
    recordedByName: "Amina Accounts",
    reversibleAmount: 300,
  },
  {
    id: PAYMENT_ONE_ID,
    receiptNumber: "RCPT-2026-AAA",
    transactionType: "payment",
    amount: 600,
    method: "cash",
    paidAt: "2026-12-01T12:00:00.000Z",
    reference: "REF-1",
    notes: null,
    studentFeeId: FEE_ONE_ID,
    studentId: SARA_ID,
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    className: "Grade 1",
    sectionName: "A",
    categoryName: "Monthly Fee",
    structureName: "Grade 1 Monthly Tuition",
    academicSessionName: "2026-2027",
    invoiceNumber: "INV-2026-0001",
    relatedPaymentId: null,
    relatedReceiptNumber: null,
    recordedById: null,
    recordedByName: "Amina Accounts",
    reversibleAmount: 500,
  },
  {
    id: REFUND_ID,
    receiptNumber: "RCPT-2026-DDD",
    transactionType: "refund",
    amount: 100,
    method: "cash",
    paidAt: "2026-12-02T12:00:00.000Z",
    reference: null,
    notes: "Partial refund",
    studentFeeId: FEE_ONE_ID,
    studentId: SARA_ID,
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    className: "Grade 1",
    sectionName: "A",
    categoryName: "Monthly Fee",
    structureName: "Grade 1 Monthly Tuition",
    academicSessionName: "2026-2027",
    invoiceNumber: "INV-2026-0001",
    relatedPaymentId: PAYMENT_ONE_ID,
    relatedReceiptNumber: "RCPT-2026-AAA",
    recordedById: null,
    recordedByName: "Amina Accounts",
    reversibleAmount: 0,
  },
];

describe("finance report domain", () => {
  it("normalizes valid filters and ignores invalid dates and identifiers", () => {
    expect(
      normalizeFinanceReportFilters({
        fromDate: " 2026-12-01 ",
        toDate: "2026-12-31",
        studentId: SARA_ID,
      }),
    ).toEqual({
      fromDate: "2026-12-01",
      toDate: "2026-12-31",
      studentId: SARA_ID,
    });

    expect(
      normalizeFinanceReportFilters({
        fromDate: "2026-13-01",
        toDate: "not-a-date",
        studentId: "not-a-uuid",
      }),
    ).toEqual({
      fromDate: null,
      toDate: null,
      studentId: null,
    });
  });

  it("derives deterministic UTC date keys from timestamps and dates", () => {
    expect(getFinanceReportDateKey("2026-12-01T23:30:00.000Z")).toBe(
      "2026-12-01",
    );
    expect(getFinanceReportDateKey("2026-12-01")).toBe("2026-12-01");
    expect(getFinanceReportDateKey(new Date("2026-11-15T10:00:00.000Z"))).toBe(
      "2026-11-15",
    );
  });

  it("builds school finance summaries, collections, dues, and statements", () => {
    const report = buildFinanceReport({
      fees,
      transactions,
      today: "2026-12-31",
      filters: { studentId: SARA_ID },
    });

    expect(report.fromDate).toBeNull();
    expect(report.toDate).toBeNull();
    expect(report.selectedStudentId).toBe(SARA_ID);
    expect(report.asOfDate).toBe("2026-12-31");
    expect(report.summary).toEqual({
      totalNetDue: 2500,
      totalPaid: 1000,
      totalOutstanding: 1500,
      totalOverdue: 500,
      overdueFeeCount: 1,
      periodGrossPayments: 1100,
      periodReversals: 100,
      periodNetCollected: 1000,
      periodTransactionCount: 4,
      collectionRate: 40,
    });

    expect(report.collectionsByCategory).toEqual([
      {
        categoryName: "Cultural Fee",
        grossPayments: 300,
        reversals: 0,
        netCollected: 300,
        transactionCount: 1,
      },
      {
        categoryName: "Monthly Fee",
        grossPayments: 800,
        reversals: 100,
        netCollected: 700,
        transactionCount: 3,
      },
    ]);

    expect(report.collectionsByDate).toEqual([
      {
        date: "2026-11-15",
        grossPayments: 300,
        reversals: 0,
        netCollected: 300,
        transactionCount: 1,
      },
      {
        date: "2026-12-01",
        grossPayments: 800,
        reversals: 0,
        netCollected: 800,
        transactionCount: 2,
      },
      {
        date: "2026-12-02",
        grossPayments: 0,
        reversals: 100,
        netCollected: -100,
        transactionCount: 1,
      },
    ]);

    expect(report.outstandingDues).toEqual([
      expect.objectContaining({
        studentFeeId: FEE_ONE_ID,
        studentName: "Sara Khan",
        balance: 500,
        isOverdue: true,
      }),
      expect.objectContaining({
        studentFeeId: FEE_THREE_ID,
        studentName: "Ali Khan",
        balance: 1000,
        isOverdue: false,
      }),
    ]);
    expect(report.outstandingDues.some((due) => due.studentFeeId === FEE_WAIVED_ID)).toBe(false);

    expect(report.studentSummaries).toEqual([
      {
        studentId: ALI_ID,
        studentName: "Ali Khan",
        admissionNumber: "ADM-2026-0002",
        className: "Grade 1",
        sectionName: "B",
        feeCount: 2,
        netDue: 1200,
        paidAmount: 200,
        balance: 1000,
      },
      {
        studentId: SARA_ID,
        studentName: "Sara Khan",
        admissionNumber: "ADM-2026-0001",
        className: "Grade 1",
        sectionName: "A",
        feeCount: 2,
        netDue: 1300,
        paidAmount: 800,
        balance: 500,
      },
    ]);

    expect(report.statement).toMatchObject({
      studentId: SARA_ID,
      studentName: "Sara Khan",
      admissionNumber: "ADM-2026-0001",
      className: "Grade 1",
      sectionName: "A",
      feeCount: 2,
      netDue: 1300,
      paidAmount: 800,
      balance: 500,
    });
    expect(report.statement?.fees.map((fee) => fee.id)).toEqual([
      FEE_ONE_ID,
      FEE_TWO_ID,
    ]);
    expect(
      report.statement?.transactions.map(
        (transaction) => transaction.receiptNumber,
      ),
    ).toEqual(["RCPT-2026-BBB", "RCPT-2026-AAA", "RCPT-2026-DDD"]);
  });

  it("applies date filters to collection period totals without changing all-time balances", () => {
    const report = buildFinanceReport({
      fees,
      transactions,
      today: "2026-12-31",
      filters: {
        fromDate: "2026-12-01",
        toDate: "2026-12-31",
      },
    });

    expect(report.fromDate).toBe("2026-12-01");
    expect(report.toDate).toBe("2026-12-31");
    expect(report.summary).toMatchObject({
      totalNetDue: 2500,
      totalPaid: 1000,
      totalOutstanding: 1500,
      periodGrossPayments: 800,
      periodReversals: 100,
      periodNetCollected: 700,
      periodTransactionCount: 3,
    });
    expect(report.collectionsByCategory).toEqual([
      {
        categoryName: "Monthly Fee",
        grossPayments: 800,
        reversals: 100,
        netCollected: 700,
        transactionCount: 3,
      },
    ]);
    expect(report.collectionsByDate.map((row) => row.date)).toEqual([
      "2026-12-01",
      "2026-12-02",
    ]);
    expect(report.statement).toBeNull();
  });

  it("returns no statement for unknown or invalid students and handles empty data", () => {
    const unknownStudentId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

    const unknownReport = buildFinanceReport({
      fees,
      transactions,
      filters: { studentId: unknownStudentId },
    });
    expect(unknownReport.selectedStudentId).toBe(unknownStudentId);
    expect(unknownReport.statement).toBeNull();

    const invalidStudentReport = buildFinanceReport({
      fees,
      transactions,
      filters: { studentId: "bad-student" },
    });
    expect(invalidStudentReport.selectedStudentId).toBeNull();
    expect(invalidStudentReport.statement).toBeNull();

    const emptyReport = buildFinanceReport({
      fees: [],
      transactions: [],
    });
    expect(emptyReport.summary).toEqual({
      totalNetDue: 0,
      totalPaid: 0,
      totalOutstanding: 0,
      totalOverdue: 0,
      overdueFeeCount: 0,
      periodGrossPayments: 0,
      periodReversals: 0,
      periodNetCollected: 0,
      periodTransactionCount: 0,
      collectionRate: 0,
    });
    expect(emptyReport.collectionsByCategory).toEqual([]);
    expect(emptyReport.collectionsByDate).toEqual([]);
    expect(emptyReport.outstandingDues).toEqual([]);
    expect(emptyReport.studentSummaries).toEqual([]);
    expect(emptyReport.statement).toBeNull();
  });
});
