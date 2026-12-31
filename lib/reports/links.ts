import type { FinanceReportExportType } from "@/lib/reports/csv";
import type { FinanceReportFilters } from "@/lib/reports/types";

function appendFilterParams(
  params: URLSearchParams,
  filters: FinanceReportFilters,
) {
  const fromDate = filters.fromDate?.trim();
  const toDate = filters.toDate?.trim();
  const studentId = filters.studentId?.trim();

  if (fromDate) {
    params.set("from", fromDate);
  }

  if (toDate) {
    params.set("to", toDate);
  }

  if (studentId) {
    params.set("studentId", studentId);
  }
}

export function getFinanceReportExportHref(
  reportType: FinanceReportExportType,
  filters: FinanceReportFilters = {},
): string {
  const params = new URLSearchParams({ report: reportType });
  appendFilterParams(params, filters);

  return `/finance/reports/export?${params.toString()}`;
}

export function getFinanceReportHref(
  filters: FinanceReportFilters = {},
): string {
  const params = new URLSearchParams();
  appendFilterParams(params, filters);

  const queryString = params.toString();

  return queryString ? `/finance/reports?${queryString}` : "/finance/reports";
}

export function getFinanceReportStudentHref(
  studentId: string,
  filters: FinanceReportFilters = {},
): string {
  return getFinanceReportHref({
    fromDate: filters.fromDate,
    toDate: filters.toDate,
    studentId,
  });
}
