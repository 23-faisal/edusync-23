import "server-only";

import { z } from "zod";

import { getPaymentWorkspace } from "@/lib/payments/queries";
import {
  buildFinanceReport,
  normalizeFinanceReportFilters,
} from "@/lib/reports/domain";
import type { FinanceReport, FinanceReportFilters } from "@/lib/reports/types";

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

export async function getFinanceReport(
  schoolId: string,
  filters: FinanceReportFilters = {},
): Promise<FinanceReport> {
  if (!isUuid(schoolId)) {
    return buildFinanceReport({
      fees: [],
      transactions: [],
      filters: normalizeFinanceReportFilters(filters),
    });
  }

  const workspace = await getPaymentWorkspace(schoolId);

  return buildFinanceReport({
    fees: workspace.fees,
    transactions: workspace.transactions,
    filters,
  });
}
