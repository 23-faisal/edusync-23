import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({
  requireRole: vi.fn(),
}));

import { getFieldErrors } from "@/lib/academic/action-utils";
import { canManageStudents } from "@/lib/students/access";
import {
  formatAdmissionNumber,
  getAdmissionNumberPrefix,
  getAdmissionYear,
  getNextAdmissionNumber,
  normalizeAdmissionNumber,
} from "@/lib/students/admission";
import {
  STUDENT_STATUS_OPTIONS,
  formatStudentStatus,
  getStudentStatusBadgeVariant,
} from "@/lib/students/display";
import {
  createStudentSchema,
  studentDetailsSchema,
  studentStatusSchema,
} from "@/lib/students/validation";

const validBase = {
  fullName: "Amina Khan",
  email: "Amina@Example.com",
  admissionNumber: "adm-2026-0001",
  classId: "11111111-1111-4111-8111-111111111111",
  sectionId: "22222222-2222-4222-8222-222222222222",
  dateOfBirth: "2015-04-12",
  admissionDate: "2026-09-01",
  phone: "+1 555 0100",
  address: "12 School Street",
};

describe("student admission number helpers", () => {
  it("normalizes, formats, and derives prefixes", () => {
    expect(normalizeAdmissionNumber(" adm-2026-0001 ")).toBe("ADM-2026-0001");
    expect(formatAdmissionNumber(2026, 7)).toBe("ADM-2026-0007");
    expect(getAdmissionNumberPrefix(2026)).toBe("ADM-2026-");
    expect(getAdmissionYear("2026-09-01")).toBe(2026);
    expect(getAdmissionYear("invalid")).toBe(new Date().getFullYear());
  });

  it("generates the next admission number for the year", () => {
    expect(getNextAdmissionNumber([], 2026)).toBe("ADM-2026-0001");
    expect(
      getNextAdmissionNumber(
        ["ADM-2025-0099", "ADM-2026-0003", "ADM-2026-0010", "OTHER"],
        2026,
      ),
    ).toBe("ADM-2026-0011");
    expect(
      getNextAdmissionNumber(
        ["ADM-2026-0004", "ADM-2026-0004", "ADM-2027-0020"],
        2026,
      ),
    ).toBe("ADM-2026-0005");
  });
});

describe("student validation", () => {
  it("accepts and normalizes a valid registration", () => {
    const parsed = createStudentSchema.safeParse({
      ...validBase,
      password: "Student123",
      confirmPassword: "Student123",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("amina@example.com");
      expect(parsed.data.admissionNumber).toBe("ADM-2026-0001");
    }
  });

  it("allows auto-generated admission numbers and unassigned classes", () => {
    const parsed = createStudentSchema.safeParse({
      ...validBase,
      admissionNumber: null,
      classId: null,
      sectionId: null,
      dateOfBirth: null,
      phone: null,
      address: null,
      password: "Student123",
      confirmPassword: "Student123",
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects mismatched and weak passwords with field errors", () => {
    const mismatch = createStudentSchema.safeParse({
      ...validBase,
      password: "Student123",
      confirmPassword: "Student456",
    });

    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(getFieldErrors(mismatch.error)).toMatchObject({
        confirmPassword: "Passwords do not match.",
      });
    }

    const weak = createStudentSchema.safeParse({
      ...validBase,
      password: "short",
      confirmPassword: "short",
    });

    expect(weak.success).toBe(false);
    if (!weak.success) {
      expect(getFieldErrors(weak.error).password).toBeTruthy();
    }
  });

  it("rejects invalid emails, dates, and impossible relationships", () => {
    const parsed = createStudentSchema.safeParse({
      ...validBase,
      email: "not-an-email",
      admissionNumber: "bad admission number",
      dateOfBirth: "2026-09-02",
      admissionDate: "2026-09-01",
      classId: null,
      sectionId: "22222222-2222-4222-8222-222222222222",
      password: "Student123",
      confirmPassword: "Student123",
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const errors = getFieldErrors(parsed.error);
      expect(errors.email).toBeTruthy();
      expect(errors.admissionNumber).toBeTruthy();
      expect(errors.dateOfBirth).toBe(
        "Date of birth must be before the admission date.",
      );
      expect(errors.classId).toBe(
        "Select a class before selecting a section.",
      );
    }
  });

  it("validates edit details without requiring a password", () => {
    const parsed = studentDetailsSchema.safeParse({
      ...validBase,
      admissionNumber: null,
      email: "student@example.com",
    });

    expect(parsed.success).toBe(true);

    const invalid = studentDetailsSchema.safeParse({
      ...validBase,
      admissionDate: "2026-02-31",
      admissionNumber: null,
    });

    expect(invalid.success).toBe(false);
  });

  it("validates student status values", () => {
    for (const status of ["active", "inactive", "graduated", "transferred"]) {
      expect(studentStatusSchema.safeParse(status).success).toBe(true);
    }

    expect(studentStatusSchema.safeParse("deleted").success).toBe(false);
  });
});

describe("student display and access helpers", () => {
  it("formats status labels and badge variants", () => {
    expect(formatStudentStatus("active")).toBe("Active");
    expect(formatStudentStatus("graduated")).toBe("Graduated");
    expect(formatStudentStatus("other")).toBe("other");
    expect(getStudentStatusBadgeVariant("active")).toBe("default");
    expect(getStudentStatusBadgeVariant("inactive")).toBe("secondary");
    expect(getStudentStatusBadgeVariant("graduated")).toBe("outline");
    expect(getStudentStatusBadgeVariant("transferred")).toBe("destructive");
    expect(STUDENT_STATUS_OPTIONS.map((option) => option.value)).toEqual([
      "active",
      "inactive",
      "graduated",
      "transferred",
    ]);
  });

  it("allows only signed-in administrators to manage students", () => {
    expect(canManageStudents({ role: "admin" })).toBe(true);
    expect(canManageStudents({ role: "admin", isGuest: true })).toBe(false);
    expect(canManageStudents({ role: "teacher" })).toBe(false);
    expect(canManageStudents({ role: "student" })).toBe(false);
    expect(canManageStudents({ role: "parent" })).toBe(false);
  });
});
