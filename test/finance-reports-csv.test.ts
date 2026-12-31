import { describe, expect, it } from "vitest";

import type { FeeLedgerRow, StudentFeeRow } from "@/lib/fees/types";
import {
  buildCollectionsByCategoryCsv,
  buildCollectionsByDateCsv,
  buildCsv,
  buildOutstandingDuesCsv,
  buildStudentStatementCsv,
  escapeCsvCell,
  getFinanceReportCsv,
  getFinanceReportCsvFilename,
} from "@/lib/reports/csv";
import { buildFinanceReport } from "@/lib/reports/domain";
import {
  getFinanceReportExportHref,
  getFinanceReportHref,
  getFinanceReportStudentHref,
} from "@/lib/reports/links";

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
    amount: 600,
    method: "cash",
    paidAt: "2026-12-01T12:00:00.000Z",
    reference: "REF-1",
    notes: "Paid at front desk",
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

function makeReport(filters: { fromDate?: string; toDate?: string; studentId?: string } = {}) {
  return buildFinanceReport({
    fees,
    transactions,
    filters: { studentId: SARA_ID, ...filters },
    today: "2026-12-31",
  });
}

describe("finance report CSV exports", () => {
  it("escapes CSV cells, quotes delimiters, and blocks formula injection", () => {
    expect(escapeCsvCell("plain text")).toBe("plain text");
    expect(escapeCsvCell('Name, "quoted"')).toBe('"Name, ""quoted"""');
    expect(escapeCsvCell("line one\nline two")).toBe('"line one\nline two"');
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+123")).toBe("'+123");
    expect(escapeCsvCell(-123.45)).toBe("-123.45");
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(undefined)).toBe("");

    expect(
      buildCsv([
        ["A", "B"],
        ["1", "two, three"],
      ]),
    ).toBe('A,B\r\n1,"two, three"\r\n');
  });

  it("builds category, daily, dues, and student statement CSVs", () => {
    const report = makeReport({ fromDate: "2026-12-01", toDate: "2026-12-31" });

    expect(buildCollectionsByCategoryCsv(report)).toBe(
      [
        "Category,Payments,Refunds and voids,Net collected,Transactions",
        "Monthly Fee,600,0,600,1",
        "",
      ].join("\r\n"),
    );
    expect(buildCollectionsByDateCsv(report)).toBe(
      [
        "Date,Payments,Refunds and voids,Net collected,Transactions",
        "2026-12-01,600,0,600,1",
        "",
      ].join("\r\n"),
    );
    expect(buildOutstandingDuesCsv(report)).toBe(
      [
        "Student,Admission number,Class,Section,Category,Structure,Academic session,Invoice number,Due date,Net due,Paid,Balance,Status,Overdue",
        "Sara Khan,ADM-2026-0001,Grade 1,A,Monthly Fee,Grade 1 Monthly Tuition,2026-2027,INV-2026-0001,2026-10-10,1000,500,500,partial,Yes",
        "",
      ].join("\r\n"),
    );

    const statement = report.statement;
    expect(statement).not.toBeNull();
    const statementCsv = buildStudentStatementCsv(statement!);
    expect(statementCsv).toContain("Student statement\r\n");
    expect(statementCsv).toContain("Student,Sara Khan\r\n");
    expect(statementCsv).toContain("Balance,500\r\n");
    expect(statementCsv).toContain(
      "Category,Structure,Academic session,Invoice number,Due date,Amount due,Discount,Net due,Paid,Balance,Status\r\n",
    );
    expect(statementCsv).toContain(
      "Monthly Fee,Grade 1 Monthly Tuition,2026-2027,INV-2026-0001,2026-10-10,1200,200,1000,500,500,partial\r\n",
    );
    expect(statementCsv).toContain(
      "Paid at,Receipt number,Type,Category,Structure,Amount,Method,Reference,Notes\r\n",
    );
    expect(statementCsv).toContain(
      "2026-12-01T12:00:00.000Z,RCPT-2026-AAA,payment,Monthly Fee,Grade 1 Monthly Tuition,600,cash,REF-1,Paid at front desk\r\n",
    );
  });

  it("selects CSV content and safe filenames by export type", () => {
    const report = makeReport({ fromDate: "2026-12-01", toDate: "2026-12-31" });

    expect(getFinanceReportCsv("collections-category", report)).toContain(
      "Monthly Fee",
    );
    expect(getFinanceReportCsv("collections-daily", report)).toContain(
      "2026-12-01",
    );
    expect(getFinanceReportCsv("outstanding-dues", report)).toContain(
      "Sara Khan",
    );
    expect(getFinanceReportCsv("student-statement", report)).toContain(
      "Student statement",
    );
    expect(
      getFinanceReportCsv("student-statement", makeReport({ studentId: "bad" })),
    ).toBeNull();

    expect(
      getFinanceReportCsvFilename("collections-category", report),
    ).toBe(
      "finance-collections-category-2026-12-01-to-2026-12-31.csv",
    );
    expect(
      getFinanceReportCsvFilename("collections-daily", makeReport()),
    ).toBe("finance-collections-daily.csv");
    expect(
      getFinanceReportCsvFilename("outstanding-dues", report),
    ).toBe("finance-outstanding-dues-2026-12-01-to-2026-12-31.csv");
    expect(
      getFinanceReportCsvFilename("student-statement", report),
    ).toBe("student-statement-ADM-2026-0001.csv");
    expect(
      getFinanceReportCsvFilename("student-statement", makeReport({ studentId: "bad" })),
    ).toBe("student-statement-student.csv");
  });

  it("builds report links with filters and escapes query parameters", () => {
    expect(getFinanceReportHref()).toBe("/finance/reports");
    expect(
      getFinanceReportHref({
        fromDate: "2026-12-01",
        toDate: "2026-12-31",
      }),
    ).toBe("/finance/reports?from=2026-12-01&to=2026-12-31");
    expect(
      getFinanceReportStudentHref(SARA_ID, {
        fromDate: "2026-12-01",
        toDate: "2026-12-31",
      }),
    ).toBe(
      `/finance/reports?from=2026-12-01&to=2026-12-31&studentId=${SARA_ID}`,
    );
    expect(
      getFinanceReportExportHref("student-statement", {
        fromDate: "2026-12-01",
        studentId: SARA_ID,
      }),
    ).toBe(
      `/finance/reports/export?report=student-statement&from=2026-12-01&studentId=${SARA_ID}`,
    );
  });
});
