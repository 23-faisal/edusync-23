import "server-only";

import { can } from "@/lib/auth/permissions";
import type { UserRole } from "@/lib/db/schema/auth";

export const FINANCE_REPORTS_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. You are viewing finance reports for the designated preview school only.";

export const FINANCE_REPORTS_READ_ONLY_NOTICE =
  "You have read-only access to finance reports. Accounts users and Super Admins manage finance operations; Administrators can review and export school finance reports without changing records.";

export function canViewFinanceReports(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "finance.reports.view");
}

export function canExportFinanceReports(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "finance.reports.export");
}

export function canManageFinance(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "finance.manage");
}
