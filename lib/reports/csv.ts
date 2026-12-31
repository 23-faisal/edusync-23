import type {
  FinanceReport,
  FinanceStudentStatement,
} from "@/lib/reports/types";

export type CsvValue = string | number | null | undefined;

const POTENTIAL_FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function escapeCsvCell(value: CsvValue): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }

  const safeValue = POTENTIAL_FORMULA_PREFIX.test(value) ? `'${value}` : value;

  if (/[",\r\n]/.test(safeValue)) {
    return `"${safeValue.replace(/"/g, '""')}"`;
  }

  return safeValue;
}

export function buildCsv(rows: CsvValue[][]): string {
  return `${rows
    .map((row) => row.map((cell) => escapeCsvCell(cell)).join(","))
    .join("\r\n")}\r\n`;
}

export function buildCollectionsByCategoryCsv(report: FinanceReport): string {
  return buildCsv([
    [
      "Category",
      "Payments",
      "Refunds and voids",
      "Net collected",
      "Transactions",
    ],
    ...report.collectionsByCategory.map((row) => [
      row.categoryName,
      row.grossPayments,
      row.reversals,
      row.netCollected,
      row.transactionCount,
    ]),
  ]);
}

export function buildCollectionsByDateCsv(report: FinanceReport): string {
  return buildCsv([
    [
      "Date",
      "Payments",
      "Refunds and voids",
      "Net collected",
      "Transactions",
    ],
    ...report.collectionsByDate.map((row) => [
      row.date,
      row.grossPayments,
      row.reversals,
      row.netCollected,
      row.transactionCount,
    ]),
  ]);
}

export function buildOutstandingDuesCsv(report: FinanceReport): string {
  return buildCsv([
    [
      "Student",
      "Admission number",
      "Class",
      "Section",
      "Category",
      "Structure",
      "Academic session",
      "Invoice number",
      "Due date",
      "Net due",
      "Paid",
      "Balance",
      "Status",
      "Overdue",
    ],
    ...report.outstandingDues.map((row) => [
      row.studentName,
      row.admissionNumber,
      row.className,
      row.sectionName,
      row.categoryName,
      row.structureName,
      row.academicSessionName,
      row.invoiceNumber,
      row.dueDate,
      row.netDue,
      row.paidAmount,
      row.balance,
      row.status,
      row.isOverdue ? "Yes" : "No",
    ]),
  ]);
}

export function buildStudentStatementCsv(
  statement: FinanceStudentStatement,
): string {
  return buildCsv([
    ["Student statement"],
    ["Student", statement.studentName],
    ["Admission number", statement.admissionNumber],
    ["Class", statement.className],
    ["Section", statement.sectionName],
    ["Fee items", statement.feeCount],
    ["Net due", statement.netDue],
    ["Paid", statement.paidAmount],
    ["Balance", statement.balance],
    [],
    ["Fees"],
    [
      "Category",
      "Structure",
      "Academic session",
      "Invoice number",
      "Due date",
      "Amount due",
      "Discount",
      "Net due",
      "Paid",
      "Balance",
      "Status",
    ],
    ...statement.fees.map((fee) => [
      fee.categoryName,
      fee.structureName,
      fee.academicSessionName,
      fee.invoiceNumber,
      fee.dueDate,
      fee.amountDue,
      fee.discount,
      fee.netDue,
      fee.paidAmount,
      fee.balance,
      fee.status,
    ]),
    [],
    ["Transactions"],
    [
      "Paid at",
      "Receipt number",
      "Type",
      "Category",
      "Structure",
      "Amount",
      "Method",
      "Reference",
      "Notes",
    ],
    ...statement.transactions.map((transaction) => [
      transaction.paidAt,
      transaction.receiptNumber,
      transaction.transactionType,
      transaction.categoryName,
      transaction.structureName,
      transaction.amount,
      transaction.method,
      transaction.reference,
      transaction.notes,
    ]),
  ]);
}

export type FinanceReportExportType =
  | "collections-category"
  | "collections-daily"
  | "outstanding-dues"
  | "student-statement";

function sanitizeFilenamePart(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, "_") || "export";
}

function dateRangeSuffix(report: FinanceReport): string {
  if (report.fromDate && report.toDate) {
    return `-${report.fromDate}-to-${report.toDate}`;
  }

  if (report.fromDate) {
    return `-from-${report.fromDate}`;
  }

  if (report.toDate) {
    return `-to-${report.toDate}`;
  }

  return "";
}

export function getFinanceReportCsv(
  reportType: FinanceReportExportType,
  report: FinanceReport,
): string | null {
  if (reportType === "collections-category") {
    return buildCollectionsByCategoryCsv(report);
  }

  if (reportType === "collections-daily") {
    return buildCollectionsByDateCsv(report);
  }

  if (reportType === "outstanding-dues") {
    return buildOutstandingDuesCsv(report);
  }

  if (!report.statement) {
    return null;
  }

  return buildStudentStatementCsv(report.statement);
}

export function getFinanceReportCsvFilename(
  reportType: FinanceReportExportType,
  report: FinanceReport,
): string {
  if (reportType === "student-statement") {
    const admissionNumber = report.statement?.admissionNumber || "student";

    return `student-statement-${sanitizeFilenamePart(admissionNumber)}.csv`;
  }

  return `finance-${reportType}${dateRangeSuffix(report)}.csv`;
}
