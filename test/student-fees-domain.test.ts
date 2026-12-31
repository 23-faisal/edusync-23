import { describe, expect, it } from "vitest";

import {
  assignStudentFeesSchema,
  generateStudentFeesSchema,
  updateStudentFeeSchema,
} from "@/lib/fees/validation";
import { formatAuditAction } from "@/lib/schools/display";

const STRUCTURE_ID = "11111111-1111-4111-8111-111111111111";
const STUDENT_ONE_ID = "22222222-2222-4222-8222-222222222222";
const STUDENT_TWO_ID = "33333333-3333-4333-8333-333333333333";
const SESSION_ID = "44444444-4444-4444-8444-444444444444";
const CLASS_ID = "55555555-5555-4555-8555-555555555555";
const FEE_ID = "66666666-6666-4666-8666-666666666666";

describe("student fee assignment validation", () => {
  const validAssignment = {
    feeStructureId: STRUCTURE_ID,
    studentIds: [STUDENT_ONE_ID, STUDENT_TWO_ID],
    dueDate: "2026-10-10",
    discount: 100,
  };

  it("accepts a valid assignment with a discount and due date", () => {
    const parsed = assignStudentFeesSchema.safeParse(validAssignment);

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual(validAssignment);
    }
  });

  it("allows a null due date and zero discount", () => {
    expect(
      assignStudentFeesSchema.safeParse({
        ...validAssignment,
        dueDate: null,
        discount: 0,
      }).success,
    ).toBe(true);
  });

  it("rejects invalid structure, student, due date, and discount input", () => {
    expect(
      assignStudentFeesSchema.safeParse({
        ...validAssignment,
        feeStructureId: "bad",
      }).success,
    ).toBe(false);
    expect(
      assignStudentFeesSchema.safeParse({
        ...validAssignment,
        studentIds: [],
      }).success,
    ).toBe(false);
    expect(
      assignStudentFeesSchema.safeParse({
        ...validAssignment,
        studentIds: ["bad"],
      }).success,
    ).toBe(false);
    expect(
      assignStudentFeesSchema.safeParse({
        ...validAssignment,
        studentIds: [STUDENT_ONE_ID, STUDENT_ONE_ID],
      }).success,
    ).toBe(false);
    expect(
      assignStudentFeesSchema.safeParse({
        ...validAssignment,
        studentIds: Array.from(
          { length: 501 },
          (_, index) =>
            `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
        ),
      }).success,
    ).toBe(false);
    expect(
      assignStudentFeesSchema.safeParse({
        ...validAssignment,
        dueDate: "10/10/2026",
      }).success,
    ).toBe(false);
    expect(
      assignStudentFeesSchema.safeParse({
        ...validAssignment,
        discount: -1,
      }).success,
    ).toBe(false);
    expect(
      assignStudentFeesSchema.safeParse({
        ...validAssignment,
        discount: Number.NaN,
      }).success,
    ).toBe(false);
    expect(
      assignStudentFeesSchema.safeParse({
        ...validAssignment,
        discount: 10000001,
      }).success,
    ).toBe(false);
  });
});

describe("student fee generation validation", () => {
  it("accepts a session with or without a class", () => {
    expect(
      generateStudentFeesSchema.safeParse({
        academicSessionId: SESSION_ID,
        classId: CLASS_ID,
      }).success,
    ).toBe(true);
    expect(
      generateStudentFeesSchema.safeParse({
        academicSessionId: SESSION_ID,
        classId: null,
      }).success,
    ).toBe(true);
  });

  it("rejects invalid session and class identifiers", () => {
    expect(
      generateStudentFeesSchema.safeParse({
        academicSessionId: "bad",
        classId: null,
      }).success,
    ).toBe(false);
    expect(
      generateStudentFeesSchema.safeParse({
        academicSessionId: SESSION_ID,
        classId: "bad",
      }).success,
    ).toBe(false);
  });
});

describe("student fee update validation", () => {
  it("accepts pending and waived statuses with a due date or null", () => {
    expect(
      updateStudentFeeSchema.safeParse({
        discount: 0,
        dueDate: null,
        status: "pending",
      }).success,
    ).toBe(true);
    expect(
      updateStudentFeeSchema.safeParse({
        discount: 500,
        dueDate: "2026-11-01",
        status: "waived",
      }).success,
    ).toBe(true);
  });

  it("rejects invalid discounts, due dates, and statuses", () => {
    expect(
      updateStudentFeeSchema.safeParse({
        discount: -1,
        dueDate: null,
        status: "pending",
      }).success,
    ).toBe(false);
    expect(
      updateStudentFeeSchema.safeParse({
        discount: 0,
        dueDate: "not-a-date",
        status: "pending",
      }).success,
    ).toBe(false);
    expect(
      updateStudentFeeSchema.safeParse({
        discount: 0,
        dueDate: null,
        status: "paid",
      }).success,
    ).toBe(false);
    expect(
      updateStudentFeeSchema.safeParse({
        id: FEE_ID,
        discount: 0,
        dueDate: null,
        status: "overdue",
      }).success,
    ).toBe(false);
  });
});

describe("student fee audit labels", () => {
  it("formats student fee audit actions for the History view", () => {
    expect(formatAuditAction("student_fee.assigned")).toBe(
      "Student fee assigned",
    );
    expect(formatAuditAction("student_fee.generated")).toBe(
      "Student fee dues generated",
    );
    expect(formatAuditAction("student_fee.updated")).toBe(
      "Student fee updated",
    );
    expect(formatAuditAction("student_fee.deleted")).toBe(
      "Student fee deleted",
    );
  });
});
