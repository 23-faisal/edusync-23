import { getTableColumns } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  examResultPublicationStatusEnum,
  examResultStatusEnum,
  examResults,
  examSchedules,
  exams,
  examStatusEnum,
  gradeBands,
  gradingScales,
  marks,
} from "@/lib/db/schema";

describe("examination schema", () => {
  it("defines exam and result statuses", () => {
    expect(examStatusEnum.enumValues).toEqual([
      "draft",
      "scheduled",
      "ongoing",
      "completed",
      "published",
    ]);
    expect(examResultStatusEnum.enumValues).toEqual([
      "pass",
      "fail",
      "incomplete",
    ]);
    expect(examResultPublicationStatusEnum.enumValues).toEqual([
      "draft",
      "published",
    ]);
  });

  it("defines exams, schedules, marks, grading, and results", () => {
    expect(Object.keys(getTableColumns(exams))).toEqual(
      expect.arrayContaining(["academicSessionId", "name", "status"]),
    );
    expect(Object.keys(getTableColumns(examSchedules))).toEqual(
      expect.arrayContaining([
        "examId",
        "classId",
        "subjectId",
        "examDate",
        "maxMarks",
        "passingMarks",
      ]),
    );
    expect(Object.keys(getTableColumns(marks))).toEqual(
      expect.arrayContaining([
        "examScheduleId",
        "studentId",
        "marksObtained",
        "isAbsent",
      ]),
    );
    expect(Object.keys(getTableColumns(gradingScales))).toEqual(
      expect.arrayContaining(["name", "isActive"]),
    );
    expect(Object.keys(getTableColumns(gradeBands))).toEqual(
      expect.arrayContaining([
        "gradingScaleId",
        "grade",
        "minPercentage",
        "maxPercentage",
      ]),
    );
    expect(Object.keys(getTableColumns(examResults))).toEqual(
      expect.arrayContaining([
        "examId",
        "studentId",
        "obtainedMarks",
        "percentage",
        "status",
        "publicationStatus",
        "publishedAt",
        "publishedById",
      ]),
    );
  });

  it("enforces unique schedules, marks, grade bands, and results", () => {
    expect(
      getTableConfig(examSchedules).indexes.map(
        (index) => index.config.name,
      ),
    ).toContain("exam_schedules_exam_class_subject_unique");
    expect(
      getTableConfig(marks).indexes.map((index) => index.config.name),
    ).toContain("marks_exam_schedule_student_unique");
    expect(
      getTableConfig(gradeBands).indexes.map((index) => index.config.name),
    ).toContain("grade_bands_scale_grade_unique");
    expect(
      getTableConfig(examResults).indexes.map((index) => index.config.name),
    ).toContain("exam_results_exam_student_unique");
  });
});
