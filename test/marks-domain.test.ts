import { describe, expect, it } from "vitest";

import {
  countEnteredMarks,
  formatMarksNumber,
  formatMarksObtained,
  formatMarksPercentage,
  formatMarksScore,
  studentCountLabel,
} from "@/lib/marks/display";
import {
  canAccessMarksSchedule,
  getAllowedMarksScheduleClassIds,
  getAllowedMarksSectionIds,
  isSchoolWideMarksRole,
} from "@/lib/marks/scope";
import {
  markEntrySchema,
  MARKS_MAX_ENTRIES,
  MARKS_REMARKS_MAX_LENGTH,
  saveMarksSchema,
} from "@/lib/marks/validation";

const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_STUDENT_ID = "22222222-2222-4222-8222-222222222222";
const SCHEDULE_ID = "33333333-3333-4333-8333-333333333333";
const SECTION_ID = "44444444-4444-4444-8444-444444444444";
const CLASS_ID = "55555555-5555-4555-8555-555555555555";
const OTHER_CLASS_ID = "66666666-6666-4666-8666-666666666666";
const SUBJECT_ID = "77777777-7777-4777-8777-777777777777";
const OTHER_SUBJECT_ID = "88888888-8888-4888-8888-888888888888";
const SECTION_A = "99999999-9999-4999-8999-999999999999";
const SECTION_B = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("marks validation", () => {
  it("parses valid marks entries and trims remarks", () => {
    const parsed = saveMarksSchema.safeParse({
      examScheduleId: SCHEDULE_ID,
      sectionId: SECTION_ID,
      entries: [
        {
          studentId: STUDENT_ID,
          isAbsent: false,
          marksObtained: 82.5,
          remarks: "  Strong performance  ",
        },
        {
          studentId: OTHER_STUDENT_ID,
          isAbsent: true,
          marksObtained: null,
          remarks: "   ",
        },
      ],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.entries).toEqual([
        {
          studentId: STUDENT_ID,
          isAbsent: false,
          marksObtained: 82.5,
          remarks: "Strong performance",
        },
        {
          studentId: OTHER_STUDENT_ID,
          isAbsent: true,
          marksObtained: null,
          remarks: null,
        },
      ]);
    }
  });

  it("rejects negative, excessive, or non-numeric marks", () => {
    expect(
      markEntrySchema.safeParse({
        studentId: STUDENT_ID,
        isAbsent: false,
        marksObtained: -1,
        remarks: null,
      }).success,
    ).toBe(false);

    expect(
      markEntrySchema.safeParse({
        studentId: STUDENT_ID,
        isAbsent: false,
        marksObtained: 10001,
        remarks: null,
      }).success,
    ).toBe(false);

    expect(
      markEntrySchema.safeParse({
        studentId: STUDENT_ID,
        isAbsent: false,
        marksObtained: Number.NaN,
        remarks: null,
      }).success,
    ).toBe(false);

    expect(
      markEntrySchema.safeParse({
        studentId: STUDENT_ID,
        isAbsent: false,
        marksObtained: "85",
        remarks: null,
      }).success,
    ).toBe(false);
  });

  it("rejects invalid identifiers, duplicate students, and oversized submissions", () => {
    expect(
      saveMarksSchema.safeParse({
        examScheduleId: "not-a-uuid",
        sectionId: SECTION_ID,
        entries: [
          {
            studentId: STUDENT_ID,
            isAbsent: false,
            marksObtained: 50,
            remarks: null,
          },
        ],
      }).success,
    ).toBe(false);

    expect(
      saveMarksSchema.safeParse({
        examScheduleId: SCHEDULE_ID,
        sectionId: SECTION_ID,
        entries: [],
      }).success,
    ).toBe(false);

    const duplicate = saveMarksSchema.safeParse({
      examScheduleId: SCHEDULE_ID,
      sectionId: SECTION_ID,
      entries: [
        {
          studentId: STUDENT_ID,
          isAbsent: false,
          marksObtained: 50,
          remarks: null,
        },
        {
          studentId: STUDENT_ID,
          isAbsent: false,
          marksObtained: 60,
          remarks: null,
        },
      ],
    });
    expect(duplicate.success).toBe(false);
    if (!duplicate.success) {
      expect(duplicate.error.issues[0]?.message).toBe(
        "Each student can only appear once in a marks submission.",
      );
    }

    expect(
      saveMarksSchema.safeParse({
        examScheduleId: SCHEDULE_ID,
        sectionId: SECTION_ID,
        entries: Array.from(
          { length: MARKS_MAX_ENTRIES + 1 },
          (_, index) => ({
            studentId: STUDENT_ID,
            isAbsent: false,
            marksObtained: index,
            remarks: null,
          }),
        ),
      }).success,
    ).toBe(false);

    expect(
      markEntrySchema.safeParse({
        studentId: STUDENT_ID,
        isAbsent: false,
        marksObtained: 50,
        remarks: "x".repeat(MARKS_REMARKS_MAX_LENGTH + 1),
      }).success,
    ).toBe(false);
  });
});

describe("marks display helpers", () => {
  it("formats marks, absent entries, scores, and percentages", () => {
    expect(formatMarksNumber(82.5)).toBe("82.5");
    expect(formatMarksObtained(82.5, false)).toBe("82.5");
    expect(formatMarksObtained(0, true)).toBe("Absent");
    expect(formatMarksScore(82.5, false, 100)).toBe("82.5 / 100");
    expect(formatMarksScore(0, true, 100)).toBe("Absent");
    expect(formatMarksPercentage(82.5, false, 100)).toBe("82.5%");
    expect(formatMarksPercentage(0, true, 100)).toBe("0%");
    expect(formatMarksPercentage(0, false, 0)).toBe("—");
  });

  it("counts recorded marks and labels student quantities", () => {
    expect(
      countEnteredMarks([
        { mark: { id: "mark-1" } },
        { mark: null },
        { mark: { id: "mark-2" } },
      ]),
    ).toBe(2);
    expect(studentCountLabel(1)).toBe("1 student");
    expect(studentCountLabel(2)).toBe("2 students");
  });
});

describe("marks scope helpers", () => {
  const classOnlyScope = {
    kind: "restricted" as const,
    role: "class_teacher" as const,
    classSections: [{ classId: CLASS_ID, sectionId: SECTION_A }],
    subjectSections: [
      {
        classId: CLASS_ID,
        subjectId: SUBJECT_ID,
        sectionId: SECTION_B,
      },
    ],
  };

  const subjectOnlyScope = {
    kind: "restricted" as const,
    role: "teacher" as const,
    classSections: [],
    subjectSections: [
      {
        classId: CLASS_ID,
        subjectId: SUBJECT_ID,
        sectionId: SECTION_A,
      },
    ],
  };

  it("identifies school-wide marks roles", () => {
    expect(isSchoolWideMarksRole("admin")).toBe(true);
    expect(isSchoolWideMarksRole("super_admin")).toBe(true);
    expect(isSchoolWideMarksRole("class_teacher")).toBe(false);
    expect(isSchoolWideMarksRole("teacher")).toBe(false);
    expect(isSchoolWideMarksRole("accounts")).toBe(false);
    expect(isSchoolWideMarksRole("student")).toBe(false);
    expect(isSchoolWideMarksRole("parent")).toBe(false);
  });

  it("lets class teachers access any subject in their assigned class", () => {
    expect(
      canAccessMarksSchedule(classOnlyScope, {
        classId: CLASS_ID,
        subjectId: OTHER_SUBJECT_ID,
      }),
    ).toBe(true);
    expect(
      canAccessMarksSchedule(classOnlyScope, {
        classId: OTHER_CLASS_ID,
        subjectId: SUBJECT_ID,
      }),
    ).toBe(false);
  });

  it("restricts subject teachers to their assigned class and subject", () => {
    expect(
      canAccessMarksSchedule(subjectOnlyScope, {
        classId: CLASS_ID,
        subjectId: SUBJECT_ID,
      }),
    ).toBe(true);
    expect(
      canAccessMarksSchedule(subjectOnlyScope, {
        classId: CLASS_ID,
        subjectId: OTHER_SUBJECT_ID,
      }),
    ).toBe(false);
    expect(
      canAccessMarksSchedule(subjectOnlyScope, {
        classId: OTHER_CLASS_ID,
        subjectId: SUBJECT_ID,
      }),
    ).toBe(false);
  });

  it("unions class and subject assignments for allowed schedules and sections", () => {
    expect(getAllowedMarksScheduleClassIds(classOnlyScope)).toEqual([
      CLASS_ID,
    ]);
    expect(getAllowedMarksScheduleClassIds(subjectOnlyScope)).toEqual([
      CLASS_ID,
    ]);
    expect(getAllowedMarksScheduleClassIds({ kind: "school", role: "admin" })).toBeNull();

    expect(
      getAllowedMarksSectionIds(classOnlyScope, {
        classId: CLASS_ID,
        subjectId: SUBJECT_ID,
      }),
    ).toEqual([SECTION_A, SECTION_B]);
    expect(
      getAllowedMarksSectionIds(classOnlyScope, {
        classId: CLASS_ID,
        subjectId: OTHER_SUBJECT_ID,
      }),
    ).toEqual([SECTION_A]);
    expect(
      getAllowedMarksSectionIds(subjectOnlyScope, {
        classId: CLASS_ID,
        subjectId: SUBJECT_ID,
      }),
    ).toEqual([SECTION_A]);
    expect(
      getAllowedMarksSectionIds(
        { kind: "school", role: "admin" },
        { classId: CLASS_ID, subjectId: SUBJECT_ID },
      ),
    ).toBeNull();
  });
});
