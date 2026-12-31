import { beforeEach, describe, expect, it, vi } from "vitest";

const getPaymentWorkspace = vi.hoisted(() => vi.fn());

vi.mock("@/lib/payments/queries", () => ({
  getPaymentWorkspace,
}));

import { getFinanceReport } from "@/lib/reports/queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const SARA_ID = "22222222-2222-4222-8222-222222222222";

const feeRow = {
  id: "44444444-4444-4444-8444-444444444444",
  studentId: SARA_ID,
  studentName: "Sara Khan",
  admissionNumber: "ADM-2026-0001",
  classId: null,
  className: "Grade 1",
  sectionName: "A",
  feeStructureId: "structure-1",
  structureName: "Grade 1 Monthly Tuition",
  categoryName: "Monthly Fee",
  frequency: "monthly" as const,
  academicSessionName: "2026-2027",
  amountDue: 1200,
  discount: 200,
  netDue: 1000,
  paidAmount: 500,
  balance: 500,
  dueDate: "2026-10-10",
  status: "partial",
  invoiceNumber: "INV-2026-0001",
};

const transactionRow = {
  id: "88888888-8888-4888-8888-888888888888",
  receiptNumber: "RCPT-2026-AAA",
  transactionType: "payment" as const,
  amount: 500,
  method: "cash" as const,
  paidAt: "2026-12-01T12:00:00.000Z",
  reference: "REF-1",
  notes: null,
  studentFeeId: feeRow.id,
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
};

describe("finance report queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid school identifiers without querying", async () => {
    const report = await getFinanceReport("not-a-school", {
      fromDate: "bad-date",
      studentId: "bad-student",
    });

    expect(getPaymentWorkspace).not.toHaveBeenCalled();
    expect(report.fromDate).toBeNull();
    expect(report.toDate).toBeNull();
    expect(report.selectedStudentId).toBeNull();
    expect(report.summary.totalNetDue).toBe(0);
    expect(report.statement).toBeNull();
  });

  it("loads school-scoped payment workspace data and applies report filters", async () => {
    getPaymentWorkspace.mockResolvedValueOnce({
      fees: [feeRow],
      transactions: [transactionRow],
    });

    const report = await getFinanceReport(SCHOOL_ID, {
      fromDate: "2026-12-01",
      toDate: "2026-12-31",
      studentId: SARA_ID,
    });

    expect(getPaymentWorkspace).toHaveBeenCalledTimes(1);
    expect(getPaymentWorkspace).toHaveBeenCalledWith(SCHOOL_ID);
    expect(report.fromDate).toBe("2026-12-01");
    expect(report.toDate).toBe("2026-12-31");
    expect(report.selectedStudentId).toBe(SARA_ID);
    expect(report.summary).toMatchObject({
      totalNetDue: 1000,
      totalPaid: 500,
      totalOutstanding: 500,
      periodGrossPayments: 500,
      periodNetCollected: 500,
      periodTransactionCount: 1,
    });
    expect(report.collectionsByCategory).toHaveLength(1);
    expect(report.outstandingDues).toHaveLength(1);
    expect(report.statement).toMatchObject({
      studentId: SARA_ID,
      feeCount: 1,
      balance: 500,
    });
  });
});
