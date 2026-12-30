import { describe, expect, it } from "vitest";

import {
  computeStudentResult,
  findGradeBand,
  type ResultGradeBandInput,
} from "@/lib/results/calculation";
import {
  formatResultGrade,
  formatResultPercentage,
  formatResultPublicationStatus,
  getResultPublicationBadgeVariant,
} from "@/lib/results/display";
import {
  canPublishResultSection,
  canViewResultSection,
  getViewableResultClassSections,
  isSchoolWideResultsRole,
} from "@/lib/results/scope";
import { resultSelectionSchema } from "@/lib/results/validation";

const CLASS_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_CLASS_ID = "33333333-3333-4333-8333-333333333333";
const SECTION_A = "44444444-4444-4444-8444-444444444444";
const SECTION_B = "55555555-5555-4555-8555-555555555555";
const EXAM_ID = "66666666-6666-4666-8666-666666666666";

const bands: ResultGradeBandInput[] = [
  { grade: "A+", minPercentage: 80, maxPercentage: 100, gradePoint: 4 },
  { grade: "A", minPercentage: 70, maxPercentage: 79.99, gradePoint: 3.5 },
  { grade: "B", minPercentage: 60, maxPercentage: 69.99, gradePoint: 3 },
  { grade: "C", minPercentage: 50, maxPercentage: 59.99, gradePoint: 2.5 },
  { grade: "F", minPercentage: 0, maxPercentage: 49.99, gradePoint: 0 },
];

const schedules = [
  { id: "math", maxMarks: 100, passingMarks: 33 },
  { id: "english", maxMarks: 100, passingMarks: 33 },
];

describe("result calculation", () => {
  it("calculates totals, percentage, grade, grade point, and pass status", () => {
    const result = computeStudentResult({
      schedules,
      marks: [
        { examScheduleId: "math", marksObtained: 85, isAbsent: false },
        { examScheduleId: "english", marksObtained: 75, isAbsent: false },
      ],
      gradeBands: bands,
    });

    expect(result).toEqual({
      totalMarks: 200,
      obtainedMarks: 160,
      percentage: 80,
      grade: "A+",
      gradePoint: 4,
      status: "pass",
      totalSubjects: 2,
      recordedSubjects: 2,
      absentSubjects: 0,
      failedSubjects: 0,
      missingSubjects: 0,
    });
  });

  it("fails when any subject is below passing marks or marked absent", () => {
    const belowPassing = computeStudentResult({
      schedules,
      marks: [
        { examScheduleId: "math", marksObtained: 32, isAbsent: false },
        { examScheduleId: "english", marksObtained: 90, isAbsent: false },
      ],
      gradeBands: bands,
    });
    expect(belowPassing.status).toBe("fail");
    expect(belowPassing.failedSubjects).toBe(1);
    expect(belowPassing.percentage).toBe(61);

    const absent = computeStudentResult({
      schedules,
      marks: [
        { examScheduleId: "math", marksObtained: 0, isAbsent: true },
        { examScheduleId: "english", marksObtained: 90, isAbsent: false },
      ],
      gradeBands: bands,
    });
    expect(absent.status).toBe("fail");
    expect(absent.absentSubjects).toBe(1);
    expect(absent.obtainedMarks).toBe(90);
    expect(absent.percentage).toBe(45);
  });

  it("marks missing marks as incomplete without assigning a grade", () => {
    const result = computeStudentResult({
      schedules,
      marks: [
        { examScheduleId: "math", marksObtained: 90, isAbsent: false },
      ],
      gradeBands: bands,
    });

    expect(result.status).toBe("incomplete");
    expect(result.grade).toBeNull();
    expect(result.gradePoint).toBeNull();
    expect(result.missingSubjects).toBe(1);
    expect(result.recordedSubjects).toBe(1);
    expect(result.percentage).toBe(45);
  });

  it("handles empty schedules and rounds percentages to two decimals", () => {
    expect(
      computeStudentResult({
        schedules: [],
        marks: [],
        gradeBands: bands,
      }),
    ).toMatchObject({
      totalMarks: 0,
      obtainedMarks: 0,
      percentage: 0,
      grade: null,
      status: "incomplete",
    });

    const rounded = computeStudentResult({
      schedules: [{ id: "math", maxMarks: 3, passingMarks: 1 }],
      marks: [
        { examScheduleId: "math", marksObtained: 2, isAbsent: false },
      ],
      gradeBands: [],
    });
    expect(rounded.percentage).toBe(66.67);
    expect(rounded.grade).toBeNull();
  });

  it("finds inclusive grade bands and returns null when no band matches", () => {
    expect(findGradeBand(80, bands)?.grade).toBe("A+");
    expect(findGradeBand(79.99, bands)?.grade).toBe("A");
    expect(findGradeBand(49.99, bands)?.grade).toBe("F");
    expect(findGradeBand(100, bands)?.grade).toBe("A+");
    expect(findGradeBand(101, bands)).toBeNull();
  });
});

describe("results validation and display", () => {
  it("validates exam, class, and section identifiers", () => {
    expect(
      resultSelectionSchema.safeParse({
        examId: EXAM_ID,
        classId: CLASS_ID,
        sectionId: SECTION_A,
      }).success,
    ).toBe(true);

    expect(
      resultSelectionSchema.safeParse({
        examId: "not-a-uuid",
        classId: CLASS_ID,
        sectionId: SECTION_A,
      }).success,
    ).toBe(false);
  });

  it("formats publication states, percentages, and grades", () => {
    expect(formatResultPublicationStatus("draft")).toBe("Draft");
    expect(formatResultPublicationStatus("published")).toBe("Published");
    expect(getResultPublicationBadgeVariant("published")).toBe("default");
    expect(getResultPublicationBadgeVariant("draft")).toBe("outline");
    expect(formatResultPercentage(82.5)).toBe("82.5%");
    expect(formatResultPercentage(80)).toBe("80%");
    expect(formatResultGrade("A+", 4)).toBe("A+ (4)");
    expect(formatResultGrade("A", null)).toBe("A");
    expect(formatResultGrade(null, null)).toBe("—");
  });
});

describe("results scope helpers", () => {
  const classOnlyScope = {
    kind: "restricted" as const,
    role: "class_teacher" as const,
    classSections: [{ classId: CLASS_ID, sectionId: SECTION_A }],
    subjectSections: [
      { classId: OTHER_CLASS_ID, sectionId: SECTION_B },
    ],
  };

  const subjectOnlyScope = {
    kind: "restricted" as const,
    role: "teacher" as const,
    classSections: [],
    subjectSections: [{ classId: CLASS_ID, sectionId: SECTION_A }],
  };

  it("identifies school-wide result roles", () => {
    expect(isSchoolWideResultsRole("admin")).toBe(true);
    expect(isSchoolWideResultsRole("super_admin")).toBe(true);
    expect(isSchoolWideResultsRole("class_teacher")).toBe(false);
    expect(isSchoolWideResultsRole("teacher")).toBe(false);
    expect(isSchoolWideResultsRole("accounts")).toBe(false);
    expect(isSchoolWideResultsRole("student")).toBe(false);
    expect(isSchoolWideResultsRole("parent")).toBe(false);
  });

  it("allows class teachers to publish only their assigned class sections", () => {
    expect(
      canPublishResultSection(classOnlyScope, {
        classId: CLASS_ID,
        sectionId: SECTION_A,
      }),
    ).toBe(true);
    expect(
      canPublishResultSection(classOnlyScope, {
        classId: OTHER_CLASS_ID,
        sectionId: SECTION_B,
      }),
    ).toBe(false);
    expect(
      canPublishResultSection(classOnlyScope, {
        classId: CLASS_ID,
        sectionId: SECTION_B,
      }),
    ).toBe(false);
    expect(
      canPublishResultSection(subjectOnlyScope, {
        classId: CLASS_ID,
        sectionId: SECTION_A,
      }),
    ).toBe(false);
    expect(
      canPublishResultSection({ kind: "school", role: "admin" }, {
        classId: OTHER_CLASS_ID,
        sectionId: SECTION_B,
      }),
    ).toBe(true);
  });

  it("allows view access for class and subject assignments", () => {
    expect(
      canViewResultSection(classOnlyScope, {
        classId: CLASS_ID,
        sectionId: SECTION_A,
      }),
    ).toBe(true);
    expect(
      canViewResultSection(classOnlyScope, {
        classId: OTHER_CLASS_ID,
        sectionId: SECTION_B,
      }),
    ).toBe(true);
    expect(
      canViewResultSection(subjectOnlyScope, {
        classId: CLASS_ID,
        sectionId: SECTION_A,
      }),
    ).toBe(true);
    expect(
      canViewResultSection(subjectOnlyScope, {
        classId: OTHER_CLASS_ID,
        sectionId: SECTION_B,
      }),
    ).toBe(false);
    expect(
      getViewableResultClassSections(classOnlyScope),
    ).toEqual([
      { classId: CLASS_ID, sectionId: SECTION_A },
      { classId: OTHER_CLASS_ID, sectionId: SECTION_B },
    ]);
    expect(
      getViewableResultClassSections({ kind: "school", role: "super_admin" }),
    ).toBeNull();
  });
});
