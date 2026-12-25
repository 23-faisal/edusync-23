import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({
  requireRole: vi.fn(),
}));

import { getFieldErrors } from "@/lib/academic/action-utils";
import { canManageTeachers } from "@/lib/teachers/access";
import {
  formatEmployeeId,
  getEmployeeIdPrefix,
  getEmployeeYear,
  getNextEmployeeId,
  normalizeEmployeeId,
} from "@/lib/teachers/employee";
import {
  TEACHER_STATUS_OPTIONS,
  formatTeacherStatus,
  getTeacherStatusBadgeVariant,
} from "@/lib/teachers/display";
import {
  createTeacherSchema,
  teacherDetailsSchema,
  teacherStatusSchema,
} from "@/lib/teachers/validation";

const validBase = {
  fullName: "Sara Ahmed",
  email: "Sara@Example.com",
  employeeId: "tch-2026-0001",
  phone: "+1 555 0100",
  address: "12 School Street",
  qualification: "M.Sc. Mathematics",
  joiningDate: "2026-08-15",
};

describe("teacher employee ID helpers", () => {
  it("normalizes, formats, and derives prefixes", () => {
    expect(normalizeEmployeeId(" tch-2026-0001 ")).toBe("TCH-2026-0001");
    expect(formatEmployeeId(2026, 7)).toBe("TCH-2026-0007");
    expect(getEmployeeIdPrefix(2026)).toBe("TCH-2026-");
    expect(getEmployeeYear("2026-08-15")).toBe(2026);
    expect(getEmployeeYear(null)).toBe(new Date().getFullYear());
    expect(getEmployeeYear("invalid")).toBe(new Date().getFullYear());
  });

  it("generates the next employee ID for the joining year", () => {
    expect(getNextEmployeeId([], 2026)).toBe("TCH-2026-0001");
    expect(
      getNextEmployeeId(
        ["TCH-2025-0099", "TCH-2026-0003", "TCH-2026-0010", "OTHER"],
        2026,
      ),
    ).toBe("TCH-2026-0011");
    expect(
      getNextEmployeeId(
        ["TCH-2026-0004", "TCH-2026-0004", "TCH-2027-0020"],
        2026,
      ),
    ).toBe("TCH-2026-0005");
  });
});

describe("teacher validation", () => {
  it("accepts and normalizes a valid registration", () => {
    const parsed = createTeacherSchema.safeParse({
      ...validBase,
      password: "Teacher123",
      confirmPassword: "Teacher123",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("sara@example.com");
      expect(parsed.data.employeeId).toBe("TCH-2026-0001");
    }
  });

  it("allows auto-generated employee IDs and optional details", () => {
    const parsed = createTeacherSchema.safeParse({
      ...validBase,
      employeeId: null,
      phone: null,
      address: null,
      qualification: null,
      joiningDate: null,
      password: "Teacher123",
      confirmPassword: "Teacher123",
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects mismatched and weak passwords with field errors", () => {
    const mismatch = createTeacherSchema.safeParse({
      ...validBase,
      password: "Teacher123",
      confirmPassword: "Teacher456",
    });

    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(getFieldErrors(mismatch.error)).toMatchObject({
        confirmPassword: "Passwords do not match.",
      });
    }

    const weak = createTeacherSchema.safeParse({
      ...validBase,
      password: "short",
      confirmPassword: "short",
    });

    expect(weak.success).toBe(false);
    if (!weak.success) {
      expect(getFieldErrors(weak.error).password).toBeTruthy();
    }
  });

  it("rejects invalid emails, employee IDs, and dates", () => {
    const parsed = createTeacherSchema.safeParse({
      ...validBase,
      email: "not-an-email",
      employeeId: "bad employee id",
      joiningDate: "2026-02-31",
      password: "Teacher123",
      confirmPassword: "Teacher123",
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const errors = getFieldErrors(parsed.error);
      expect(errors.email).toBeTruthy();
      expect(errors.employeeId).toBeTruthy();
      expect(errors.joiningDate).toBeTruthy();
    }
  });

  it("validates edit details without requiring a password", () => {
    const parsed = teacherDetailsSchema.safeParse({
      ...validBase,
      employeeId: null,
      qualification: null,
      joiningDate: null,
    });

    expect(parsed.success).toBe(true);

    const invalid = teacherDetailsSchema.safeParse({
      ...validBase,
      joiningDate: "2026-02-31",
    });

    expect(invalid.success).toBe(false);
  });

  it("validates teacher status values", () => {
    for (const status of ["active", "inactive", "on_leave"]) {
      expect(teacherStatusSchema.safeParse(status).success).toBe(true);
    }

    expect(teacherStatusSchema.safeParse("graduated").success).toBe(false);
  });
});

describe("teacher display and access helpers", () => {
  it("formats status labels and badge variants", () => {
    expect(formatTeacherStatus("active")).toBe("Active");
    expect(formatTeacherStatus("on_leave")).toBe("On leave");
    expect(formatTeacherStatus("other")).toBe("other");
    expect(getTeacherStatusBadgeVariant("active")).toBe("default");
    expect(getTeacherStatusBadgeVariant("inactive")).toBe("secondary");
    expect(getTeacherStatusBadgeVariant("on_leave")).toBe("outline");
    expect(TEACHER_STATUS_OPTIONS.map((option) => option.value)).toEqual([
      "active",
      "inactive",
      "on_leave",
    ]);
  });

  it("allows only signed-in administrators to manage teachers", () => {
    expect(canManageTeachers({ role: "admin" })).toBe(true);
    expect(canManageTeachers({ role: "admin", isGuest: true })).toBe(false);
    expect(canManageTeachers({ role: "teacher" })).toBe(false);
    expect(canManageTeachers({ role: "student" })).toBe(false);
    expect(canManageTeachers({ role: "parent" })).toBe(false);
  });
});
