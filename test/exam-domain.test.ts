import { describe, expect, it } from "vitest";

import {
  formatExamDateRange,
  formatExamStatus,
  formatExamTimeAndDuration,
  getExamStatusBadgeVariant,
  toExamTimeInputValue,
} from "@/lib/exams/display";
import { examScheduleSchema, examSchema } from "@/lib/exams/validation";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const EXAM_ID = "22222222-2222-4222-8222-222222222222";
const CLASS_ID = "33333333-3333-4333-8333-333333333333";
const SUBJECT_ID = "44444444-4444-4444-8444-444444444444";

describe("exam validation", () => {
  const validExam = {
    academicSessionId: SESSION_ID,
    name: "  Midterm Examination  ",
    description: "  Term assessment  ",
    startDate: "2026-10-05",
    endDate: "2026-10-15",
    status: "scheduled",
  };

  it("parses and trims valid examination input", () => {
    const parsed = examSchema.safeParse(validExam);

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toMatchObject({
        academicSessionId: SESSION_ID,
        name: "Midterm Examination",
        description: "Term assessment",
        startDate: "2026-10-05",
        endDate: "2026-10-15",
        status: "scheduled",
      });
    }
  });

  it("allows optional description and dates to be null", () => {
    const parsed = examSchema.safeParse({
      ...validExam,
      description: null,
      startDate: null,
      endDate: null,
      status: "draft",
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects invalid examination names, sessions, statuses, and dates", () => {
    expect(
      examSchema.safeParse({ ...validExam, name: "A" }).success,
    ).toBe(false);
    expect(
      examSchema.safeParse({ ...validExam, academicSessionId: "bad" }).success,
    ).toBe(false);
    expect(
      examSchema.safeParse({ ...validExam, status: "published" }).success,
    ).toBe(false);
    expect(
      examSchema.safeParse({ ...validExam, startDate: "2026-02-30" }).success,
    ).toBe(false);
    expect(
      examSchema.safeParse({ ...validExam, endDate: "2026-10-04" }).success,
    ).toBe(false);

    const descriptionTooLong = examSchema.safeParse({
      ...validExam,
      description: "x".repeat(1001),
    });
    expect(descriptionTooLong.success).toBe(false);
  });

  it("reports end date ordering on the end date field", () => {
    const parsed = examSchema.safeParse({
      ...validExam,
      startDate: "2026-10-15",
      endDate: "2026-10-05",
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.flatten().fieldErrors.endDate).toContain(
        "End date cannot be before the start date.",
      );
    }
  });

  const validSchedule = {
    examId: EXAM_ID,
    classId: CLASS_ID,
    subjectId: SUBJECT_ID,
    examDate: "2026-10-06",
    startTime: "09:30",
    durationMinutes: 120,
    room: "Hall A",
    maxMarks: 100,
    passingMarks: 33,
  };

  it("parses valid exam schedule input with optional fields omitted", () => {
    const parsed = examScheduleSchema.safeParse(validSchedule);
    expect(parsed.success).toBe(true);

    const optional = examScheduleSchema.safeParse({
      ...validSchedule,
      startTime: null,
      durationMinutes: null,
      room: null,
    });
    expect(optional.success).toBe(true);
  });

  it("rejects invalid schedule marks, duration, time, and identifiers", () => {
    expect(
      examScheduleSchema.safeParse({ ...validSchedule, passingMarks: 101 })
        .success,
    ).toBe(false);
    expect(
      examScheduleSchema.safeParse({ ...validSchedule, maxMarks: 0 }).success,
    ).toBe(false);
    expect(
      examScheduleSchema.safeParse({ ...validSchedule, passingMarks: -1 })
        .success,
    ).toBe(false);
    expect(
      examScheduleSchema.safeParse({ ...validSchedule, maxMarks: 90.5 }).success,
    ).toBe(false);
    expect(
      examScheduleSchema.safeParse({ ...validSchedule, durationMinutes: 0 })
        .success,
    ).toBe(false);
    expect(
      examScheduleSchema.safeParse({ ...validSchedule, durationMinutes: 1.5 })
        .success,
    ).toBe(false);
    expect(
      examScheduleSchema.safeParse({ ...validSchedule, startTime: "25:00" })
        .success,
    ).toBe(false);
    expect(
      examScheduleSchema.safeParse({ ...validSchedule, examDate: "2026-02-30" })
        .success,
    ).toBe(false);
    expect(
      examScheduleSchema.safeParse({ ...validSchedule, classId: "bad" })
        .success,
    ).toBe(false);
  });

  it("reports passing marks above maximum marks on the passing marks field", () => {
    const parsed = examScheduleSchema.safeParse({
      ...validSchedule,
      maxMarks: 50,
      passingMarks: 60,
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.flatten().fieldErrors.passingMarks).toContain(
        "Passing marks cannot exceed maximum marks.",
      );
    }
  });
});

describe("exam display helpers", () => {
  it("formats statuses and badge variants", () => {
    expect(formatExamStatus("draft")).toBe("Draft");
    expect(formatExamStatus("published")).toBe("Published");
    expect(formatExamStatus("unknown")).toBe("unknown");
    expect(getExamStatusBadgeVariant("published")).toBe("default");
    expect(getExamStatusBadgeVariant("ongoing")).toBe("secondary");
    expect(getExamStatusBadgeVariant("completed")).toBe("outline");
    expect(getExamStatusBadgeVariant("draft")).toBe("outline");
  });

  it("formats exam date ranges", () => {
    expect(formatExamDateRange(null, null)).toBe("Dates to be announced");
    expect(formatExamDateRange("2026-10-05", "2026-10-05")).toContain("2026");
    const range = formatExamDateRange("2026-10-05", "2026-10-15");
    expect(range).toContain("–");
    expect(range).toContain("2026");
  });

  it("formats schedule time and duration and normalizes time inputs", () => {
    expect(formatExamTimeAndDuration(null, null)).toBe("—");
    expect(formatExamTimeAndDuration(null, 90)).toContain("90 min");
    const formatted = formatExamTimeAndDuration("09:30:00", 120);
    expect(formatted).toContain("120 min");
    expect(toExamTimeInputValue("09:30:00")).toBe("09:30");
    expect(toExamTimeInputValue("09:30")).toBe("09:30");
    expect(toExamTimeInputValue(null)).toBe("");
  });
});
