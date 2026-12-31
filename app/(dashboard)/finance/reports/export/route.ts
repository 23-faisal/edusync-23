import { z } from "zod";

import { isoDateSchema } from "@/lib/academic/validation";
import { can } from "@/lib/auth/permissions";
import { getOptionalUser } from "@/lib/auth/session";
import {
  getFinanceReportCsv,
  getFinanceReportCsvFilename,
  type FinanceReportExportType,
} from "@/lib/reports/csv";
import { getFinanceReport } from "@/lib/reports/queries";
import { getOptionalSchoolContext } from "@/lib/schools/context";

const REPORT_TYPES: readonly FinanceReportExportType[] = [
  "collections-category",
  "collections-daily",
  "outstanding-dues",
  "student-statement",
];

function isReportType(value: string): value is FinanceReportExportType {
  return (REPORT_TYPES as readonly string[]).includes(value);
}

function textResponse(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

function parseOptionalDate(value: string | null): string | null | "invalid" {
  const trimmed = value?.trim() ?? "";

  if (!trimmed) {
    return null;
  }

  return isoDateSchema.safeParse(trimmed).success ? trimmed : "invalid";
}

export async function GET(request: Request) {
  const user = await getOptionalUser();

  if (!user) {
    return textResponse("Sign in to export finance reports.", 401);
  }

  if (!can(user, "finance.reports.export")) {
    return textResponse(
      "You do not have permission to export finance reports.",
      403,
    );
  }

  const context = await getOptionalSchoolContext();

  if (!context) {
    return textResponse(
      "Select an active school before exporting finance reports.",
      400,
    );
  }

  const searchParams = new URL(request.url).searchParams;
  const reportType = searchParams.get("report")?.trim() ?? "";

  if (!isReportType(reportType)) {
    return textResponse("Invalid finance report export type.", 400);
  }

  const fromDate = parseOptionalDate(searchParams.get("from"));
  const toDate = parseOptionalDate(searchParams.get("to"));

  if (fromDate === "invalid" || toDate === "invalid") {
    return textResponse(
      "Enter valid date filters in YYYY-MM-DD format.",
      400,
    );
  }

  const rawStudentId = searchParams.get("studentId")?.trim() ?? "";
  const studentId =
    reportType === "student-statement" ? rawStudentId : undefined;

  if (
    reportType === "student-statement" &&
    !studentId
  ) {
    return textResponse(
      "Select a student to export a student statement.",
      400,
    );
  }

  if (
    reportType === "student-statement" &&
    studentId &&
    !z.uuid().safeParse(studentId).success
  ) {
    return textResponse("Student statement not found.", 404);
  }

  const report = await getFinanceReport(context.schoolId, {
    fromDate: fromDate ?? undefined,
    toDate: toDate ?? undefined,
    studentId,
  });
  const csv = getFinanceReportCsv(reportType, report);

  if (!csv) {
    return textResponse("Student statement not found.", 404);
  }

  const filename = getFinanceReportCsvFilename(reportType, report);

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
