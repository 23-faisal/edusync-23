import { beforeEach, describe, expect, it, vi } from "vitest";

const getOptionalUser = vi.hoisted(() => vi.fn());
const getOptionalSchoolContext = vi.hoisted(() => vi.fn());
const getFinanceReport = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/session", () => ({
  getOptionalUser,
}));
vi.mock("@/lib/schools/context", () => ({
  getOptionalSchoolContext,
}));
vi.mock("@/lib/reports/queries", () => ({
  getFinanceReport,
}));

import { GET } from "@/app/(dashboard)/finance/reports/export/route";
import type { FeeLedgerRow, StudentFeeRow } from "@/lib/fees/types";
import { buildFinanceReport } from "@/lib/reports/domain";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const SARA_ID = "22222222-2222-4222-8222-222222222222";
const FEE_ID = "44444444-4444-4444-8444-444444444444";
const PAYMENT_ID = "88888888-8888-4888-8888-888888888888";

const fees: StudentFeeRow[] = [
  {
    id: FEE_ID,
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
];

const transactions: FeeLedgerRow[] = [
  {
    id: PAYMENT_ID,
    receiptNumber: "RCPT-2026-AAA",
    transactionType: "payment",
    amount: 500,
    method: "cash",
    paidAt: "2026-12-01T12:00:00.000Z",
    reference: "REF-1",
    notes: null,
    studentFeeId: FEE_ID,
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
];

function makeReport(filters: {
  fromDate?: string;
  toDate?: string;
  studentId?: string;
} = {}) {
  return buildFinanceReport({
    fees,
    transactions,
    filters,
    today: "2026-12-31",
  });
}

function exportRequest(query: string) {
  return GET(
    new Request(`http://localhost/finance/reports/export${query}`),
  );
}

describe("finance report export route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getOptionalUser.mockResolvedValue({
      id: "accounts-user",
      role: "accounts",
    });
    getOptionalSchoolContext.mockResolvedValue({ schoolId: SCHOOL_ID });
    getFinanceReport.mockResolvedValue(makeReport());
  });

  it("returns 401 for unauthenticated requests", async () => {
    getOptionalUser.mockResolvedValue(null);

    const response = await exportRequest("?report=collections-category");

    expect(response.status).toBe(401);
    expect(response.headers.get("content-type")).toContain("text/plain");
    expect(getFinanceReport).not.toHaveBeenCalled();
  });

  it("returns 403 for roles without finance report export permission", async () => {
    getOptionalUser.mockResolvedValue({
      id: "teacher-user",
      role: "teacher",
    });

    const response = await exportRequest("?report=collections-category");

    expect(response.status).toBe(403);
    expect(getFinanceReport).not.toHaveBeenCalled();
  });

  it("returns 400 when no active school is available", async () => {
    getOptionalUser.mockResolvedValue({
      id: "super-admin-user",
      role: "super_admin",
    });
    getOptionalSchoolContext.mockResolvedValue(null);

    const response = await exportRequest("?report=outstanding-dues");

    expect(response.status).toBe(400);
    expect(await response.text()).toContain("active school");
    expect(getFinanceReport).not.toHaveBeenCalled();
  });

  it("validates report type, date filters, and statement student selection", async () => {
    let response = await exportRequest("?report=unknown");
    expect(response.status).toBe(400);

    response = await exportRequest(
      "?report=collections-category&from=2026-13-01",
    );
    expect(response.status).toBe(400);

    response = await exportRequest("?report=collections-category&to=bad");
    expect(response.status).toBe(400);

    response = await exportRequest("?report=student-statement");
    expect(response.status).toBe(400);

    response = await exportRequest(
      "?report=student-statement&studentId=not-a-uuid",
    );
    expect(response.status).toBe(404);

    expect(getFinanceReport).not.toHaveBeenCalled();
  });

  it("returns 404 when a student statement does not exist in the active school", async () => {
    getFinanceReport.mockResolvedValueOnce(makeReport({ studentId: "bad" }));

    const response = await exportRequest(
      `?report=student-statement&studentId=${SARA_ID}`,
    );

    expect(response.status).toBe(404);
    expect(await response.text()).toContain("Student statement not found");
    expect(getFinanceReport).toHaveBeenCalledWith(SCHOOL_ID, {
      fromDate: undefined,
      toDate: undefined,
      studentId: SARA_ID,
    });
  });

  it("exports school-scoped collections by category as a CSV attachment", async () => {
    getFinanceReport.mockResolvedValueOnce(
      makeReport({
        fromDate: "2026-12-01",
        toDate: "2026-12-31",
      }),
    );

    const response = await exportRequest(
      `?report=collections-category&from=2026-12-01&to=2026-12-31&studentId=${SARA_ID}`,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/csv; charset=utf-8",
    );
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="finance-collections-category-2026-12-01-to-2026-12-31.csv"',
    );
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.text()).toBe(
      [
        "Category,Payments,Refunds and voids,Net collected,Transactions",
        "Monthly Fee,500,0,500,1",
        "",
      ].join("\r\n"),
    );
    expect(getFinanceReport).toHaveBeenCalledWith(SCHOOL_ID, {
      fromDate: "2026-12-01",
      toDate: "2026-12-31",
      studentId: undefined,
    });
  });

  it("exports a student statement CSV only for the active school student", async () => {
    getFinanceReport.mockResolvedValueOnce(
      makeReport({ studentId: SARA_ID }),
    );

    const response = await exportRequest(
      `?report=student-statement&studentId=${SARA_ID}`,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="student-statement-ADM-2026-0001.csv"',
    );
    const csv = await response.text();
    expect(csv).toContain("Student statement");
    expect(csv).toContain("Student,Sara Khan");
    expect(csv).toContain("RCPT-2026-AAA");
    expect(getFinanceReport).toHaveBeenCalledWith(SCHOOL_ID, {
      fromDate: undefined,
      toDate: undefined,
      studentId: SARA_ID,
    });
  });

  it("allows read-only admins and guest preview admins to export active-school reports", async () => {
    getOptionalUser.mockResolvedValue({
      id: "admin-user",
      role: "admin",
    });

    let response = await exportRequest("?report=collections-category");

    expect(response.status).toBe(200);
    expect(getFinanceReport).toHaveBeenCalledWith(SCHOOL_ID, {
      fromDate: undefined,
      toDate: undefined,
      studentId: undefined,
    });

    getOptionalUser.mockResolvedValue({
      id: "guest-user",
      role: "admin",
      isGuest: true,
    });
    getFinanceReport.mockResolvedValueOnce(makeReport());
    response = await exportRequest("?report=outstanding-dues");

    expect(response.status).toBe(200);
    expect(getFinanceReport).toHaveBeenLastCalledWith(SCHOOL_ID, {
      fromDate: undefined,
      toDate: undefined,
      studentId: undefined,
    });
  });

  it("ignores client-supplied school overrides and exports only the active school", async () => {
    const otherSchoolId = "99999999-9999-4999-8999-999999999999";

    const response = await exportRequest(
      `?report=outstanding-dues&schoolId=${otherSchoolId}&school=${otherSchoolId}`,
    );

    expect(response.status).toBe(200);
    expect(getFinanceReport).toHaveBeenCalledTimes(1);
    expect(getFinanceReport).toHaveBeenCalledWith(SCHOOL_ID, {
      fromDate: undefined,
      toDate: undefined,
      studentId: undefined,
    });
    expect(getFinanceReport).not.toHaveBeenCalledWith(
      otherSchoolId,
      expect.anything(),
    );
  });

  it("exports outstanding dues and daily collections CSV reports", async () => {
    let response = await exportRequest("?report=outstanding-dues");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="finance-outstanding-dues.csv"',
    );
    expect(await response.text()).toContain(
      "Sara Khan,ADM-2026-0001,Grade 1,A,Monthly Fee",
    );

    getFinanceReport.mockResolvedValueOnce(
      makeReport({ fromDate: "2026-12-01" }),
    );
    response = await exportRequest(
      "?report=collections-daily&from=2026-12-01",
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="finance-collections-daily-from-2026-12-01.csv"',
    );
    expect(await response.text()).toContain("2026-12-01,500,0,500,1");
  });
});
