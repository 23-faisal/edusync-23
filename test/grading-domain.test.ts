import { describe, expect, it } from "vitest";

import {
  formatGradePoint,
  formatPercentage,
  formatPercentageRange,
} from "@/lib/grading/display";
import { gradeBandSchema, gradingScaleSchema } from "@/lib/grading/validation";

const SCALE_ID = "11111111-1111-4111-8111-111111111111";

describe("grading validation", () => {
  it("parses and trims valid grading scale input", () => {
    const parsed = gradingScaleSchema.safeParse({
      name: "  Percentage Grading Scale  ",
      isActive: true,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        name: "Percentage Grading Scale",
        isActive: true,
      });
    }
  });

  it("rejects invalid grading scale names", () => {
    expect(
      gradingScaleSchema.safeParse({ name: "A", isActive: true }).success,
    ).toBe(false);
    expect(
      gradingScaleSchema.safeParse({ name: "   ", isActive: false }).success,
    ).toBe(false);
    expect(
      gradingScaleSchema.safeParse({ name: "x".repeat(121), isActive: true })
        .success,
    ).toBe(false);
    expect(
      gradingScaleSchema.safeParse({ name: "Valid Scale", isActive: "yes" })
        .success,
    ).toBe(false);
  });

  const validBand = {
    gradingScaleId: SCALE_ID,
    grade: "  A+  ",
    minPercentage: 80,
    maxPercentage: 100,
    gradePoint: 4,
  };

  it("parses and trims valid grade band input", () => {
    const parsed = gradeBandSchema.safeParse(validBand);

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        gradingScaleId: SCALE_ID,
        grade: "A+",
        minPercentage: 80,
        maxPercentage: 100,
        gradePoint: 4,
      });
    }
  });

  it("allows an optional grade point and equal minimum and maximum percentages", () => {
    const parsed = gradeBandSchema.safeParse({
      ...validBand,
      minPercentage: 90,
      maxPercentage: 90,
      gradePoint: null,
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects invalid identifiers, labels, ranges, and grade points", () => {
    expect(
      gradeBandSchema.safeParse({ ...validBand, gradingScaleId: "bad" })
        .success,
    ).toBe(false);
    expect(
      gradeBandSchema.safeParse({ ...validBand, grade: "   " }).success,
    ).toBe(false);
    expect(
      gradeBandSchema.safeParse({ ...validBand, grade: "x".repeat(21) })
        .success,
    ).toBe(false);
    expect(
      gradeBandSchema.safeParse({ ...validBand, minPercentage: -1 }).success,
    ).toBe(false);
    expect(
      gradeBandSchema.safeParse({ ...validBand, maxPercentage: 101 }).success,
    ).toBe(false);
    expect(
      gradeBandSchema.safeParse({ ...validBand, gradePoint: -0.5 }).success,
    ).toBe(false);
    expect(
      gradeBandSchema.safeParse({ ...validBand, gradePoint: 101 }).success,
    ).toBe(false);
  });

  it("reports maximum below minimum on the maximum percentage field", () => {
    const parsed = gradeBandSchema.safeParse({
      ...validBand,
      minPercentage: 80,
      maxPercentage: 79,
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.flatten().fieldErrors.maxPercentage).toContain(
        "Maximum percentage cannot be less than minimum percentage.",
      );
    }
  });
});

describe("grading display helpers", () => {
  it("formats percentages and percentage ranges", () => {
    expect(formatPercentage(90)).toBe("90%");
    expect(formatPercentage(87.5)).toBe("87.5%");
    expect(formatPercentageRange(80, 100)).toBe("80% – 100%");
    expect(formatPercentageRange(79.5, 89.99)).toBe("79.5% – 89.99%");
  });

  it("formats grade points and missing values", () => {
    expect(formatGradePoint(null)).toBe("—");
    expect(formatGradePoint(undefined)).toBe("—");
    expect(formatGradePoint(4)).toBe("4");
    expect(formatGradePoint(3.75)).toBe("3.75");
  });
});
