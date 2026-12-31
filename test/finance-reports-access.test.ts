import { describe, expect, it } from "vitest";

import {
  canExportFinanceReports,
  canManageFinance,
  canViewFinanceReports,
  FINANCE_REPORTS_GUEST_READ_ONLY_MESSAGE,
  FINANCE_REPORTS_READ_ONLY_NOTICE,
} from "@/lib/reports/access";

describe("finance report access helpers", () => {
  it("allows accounts, super admins, and read-only admins to view and export reports", () => {
    for (const role of ["accounts", "super_admin", "admin"] as const) {
      expect(canViewFinanceReports({ role })).toBe(true);
      expect(canExportFinanceReports({ role })).toBe(true);
    }

    expect(canViewFinanceReports({ role: "admin", isGuest: true })).toBe(true);
    expect(canExportFinanceReports({ role: "admin", isGuest: true })).toBe(true);
  });

  it("denies teachers, students, and parents access to school finance reports", () => {
    for (const role of ["teacher", "class_teacher", "student", "parent"] as const) {
      expect(canViewFinanceReports({ role })).toBe(false);
      expect(canExportFinanceReports({ role })).toBe(false);
    }
  });

  it("keeps finance mutations limited to accounts and super admins", () => {
    expect(canManageFinance({ role: "accounts" })).toBe(true);
    expect(canManageFinance({ role: "super_admin" })).toBe(true);
    expect(canManageFinance({ role: "admin" })).toBe(false);
    expect(canManageFinance({ role: "accounts", isGuest: true })).toBe(false);
    expect(canManageFinance({ role: "admin", isGuest: true })).toBe(false);
  });

  it("provides distinct guest and admin read-only notices", () => {
    expect(FINANCE_REPORTS_GUEST_READ_ONLY_MESSAGE).toContain("Guest preview");
    expect(FINANCE_REPORTS_READ_ONLY_NOTICE).toContain("read-only access");
  });
});
