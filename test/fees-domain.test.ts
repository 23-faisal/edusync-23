import { describe, expect, it } from "vitest";

import { feeFrequencyEnum } from "@/lib/db/schema";
import {
  DEFAULT_FEE_CATEGORIES,
  FEE_FREQUENCIES,
} from "@/lib/fees/constants";
import {
  formatFeeAmount,
  formatFeeDueDate,
  formatFeeFrequency,
} from "@/lib/fees/display";
import {
  feeCategorySchema,
  feeStructureSchema,
} from "@/lib/fees/validation";

const CATEGORY_ID = "11111111-1111-4111-8111-111111111111";
const SESSION_ID = "22222222-2222-4222-8222-222222222222";
const CLASS_ID = "33333333-3333-4333-8333-333333333333";

describe("fee setup defaults", () => {
  it("defines the default school fee categories and frequencies", () => {
    expect(DEFAULT_FEE_CATEGORIES.map((category) => category.name)).toEqual([
      "Admission Fee",
      "Monthly Fee",
      "Cultural Fee",
      "Other Fee",
    ]);
    expect(FEE_FREQUENCIES).toEqual(feeFrequencyEnum.enumValues);
  });
});

describe("fee category validation", () => {
  it("parses and trims valid fee category input", () => {
    const parsed = feeCategorySchema.safeParse({
      name: "  Admission Fee  ",
      description: "  One-time admission charge  ",
      isActive: true,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        name: "Admission Fee",
        description: "One-time admission charge",
        isActive: true,
      });
    }
  });

  it("allows an empty description and inactive categories", () => {
    const parsed = feeCategorySchema.safeParse({
      name: "Other Fee",
      description: null,
      isActive: false,
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects invalid fee category names, descriptions, and statuses", () => {
    expect(
      feeCategorySchema.safeParse({
        name: "A",
        description: null,
        isActive: true,
      }).success,
    ).toBe(false);
    expect(
      feeCategorySchema.safeParse({
        name: "   ",
        description: null,
        isActive: true,
      }).success,
    ).toBe(false);
    expect(
      feeCategorySchema.safeParse({
        name: "x".repeat(121),
        description: null,
        isActive: true,
      }).success,
    ).toBe(false);
    expect(
      feeCategorySchema.safeParse({
        name: "Admission Fee",
        description: "x".repeat(501),
        isActive: true,
      }).success,
    ).toBe(false);
    expect(
      feeCategorySchema.safeParse({
        name: "Admission Fee",
        description: null,
        isActive: "yes",
      }).success,
    ).toBe(false);
  });
});

describe("fee structure validation", () => {
  const validStructure = {
    categoryId: CATEGORY_ID,
    academicSessionId: SESSION_ID,
    classId: CLASS_ID,
    name: "  Grade 1 Monthly Tuition  ",
    amount: 1200,
    frequency: "monthly",
    dueDate: "2026-10-10",
    isActive: true,
  };

  it("parses and trims valid fee structure input", () => {
    const parsed = feeStructureSchema.safeParse(validStructure);

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        ...validStructure,
        name: "Grade 1 Monthly Tuition",
      });
    }
  });

  it("allows school-wide structures without a class or due date", () => {
    const parsed = feeStructureSchema.safeParse({
      ...validStructure,
      classId: null,
      dueDate: null,
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects invalid identifiers, names, amounts, frequencies, and dates", () => {
    expect(
      feeStructureSchema.safeParse({
        ...validStructure,
        categoryId: "bad",
      }).success,
    ).toBe(false);
    expect(
      feeStructureSchema.safeParse({
        ...validStructure,
        academicSessionId: "bad",
      }).success,
    ).toBe(false);
    expect(
      feeStructureSchema.safeParse({ ...validStructure, classId: "bad" })
        .success,
    ).toBe(false);
    expect(
      feeStructureSchema.safeParse({ ...validStructure, name: "A" }).success,
    ).toBe(false);
    expect(
      feeStructureSchema.safeParse({ ...validStructure, amount: 0 }).success,
    ).toBe(false);
    expect(
      feeStructureSchema.safeParse({ ...validStructure, amount: -10 }).success,
    ).toBe(false);
    expect(
      feeStructureSchema.safeParse({ ...validStructure, amount: Number.NaN })
        .success,
    ).toBe(false);
    expect(
      feeStructureSchema.safeParse({
        ...validStructure,
        amount: Number.POSITIVE_INFINITY,
      }).success,
    ).toBe(false);
    expect(
      feeStructureSchema.safeParse({
        ...validStructure,
        amount: 10000001,
      }).success,
    ).toBe(false);
    expect(
      feeStructureSchema.safeParse({
        ...validStructure,
        frequency: "weekly",
      }).success,
    ).toBe(false);
    expect(
      feeStructureSchema.safeParse({
        ...validStructure,
        dueDate: "2026-02-30",
      }).success,
    ).toBe(false);
    expect(
      feeStructureSchema.safeParse({
        ...validStructure,
        dueDate: "2026/10/10",
      }).success,
    ).toBe(false);
  });
});

describe("fee display helpers", () => {
  it("formats frequencies, amounts, and due dates", () => {
    expect(formatFeeFrequency("one_time")).toBe("One-time");
    expect(formatFeeFrequency("monthly")).toBe("Monthly");
    expect(formatFeeFrequency("per_term")).toBe("Per term");
    expect(formatFeeFrequency("custom_frequency")).toBe("custom frequency");
    expect(formatFeeAmount(1200)).toBe("$1,200.00");
    expect(formatFeeAmount(0)).toBe("$0.00");
    expect(formatFeeDueDate("2026-10-10")).toBe("Oct 10, 2026");
    expect(formatFeeDueDate(null)).toBe("—");
  });
});
