import type { ExamResultStatus } from "@/lib/db/schema";

export type ResultScheduleInput = {
  id: string;
  maxMarks: number;
  passingMarks: number;
};

export type ResultMarkInput = {
  examScheduleId: string;
  marksObtained: number;
  isAbsent: boolean;
};

export type ResultGradeBandInput = {
  grade: string;
  minPercentage: number;
  maxPercentage: number;
  gradePoint: number | null;
};

export type StudentResultComputation = {
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  grade: string | null;
  gradePoint: number | null;
  status: ExamResultStatus;
  totalSubjects: number;
  recordedSubjects: number;
  absentSubjects: number;
  failedSubjects: number;
  missingSubjects: number;
};

function roundPercentage(value: number): number {
  return Math.round(value * 100) / 100;
}

export function findGradeBand(
  percentage: number,
  bands: readonly ResultGradeBandInput[],
): ResultGradeBandInput | null {
  for (const band of bands) {
    if (percentage >= band.minPercentage && percentage <= band.maxPercentage) {
      return band;
    }
  }

  return null;
}

export function computeStudentResult(input: {
  schedules: readonly ResultScheduleInput[];
  marks: readonly ResultMarkInput[];
  gradeBands: readonly ResultGradeBandInput[];
}): StudentResultComputation {
  const { schedules, marks, gradeBands } = input;
  const marksByScheduleId = new Map(
    marks.map((mark) => [mark.examScheduleId, mark]),
  );

  let totalMarks = 0;
  let obtainedMarks = 0;
  let recordedSubjects = 0;
  let absentSubjects = 0;
  let failedSubjects = 0;
  let missingSubjects = 0;

  for (const schedule of schedules) {
    totalMarks += schedule.maxMarks;
    const mark = marksByScheduleId.get(schedule.id);

    if (!mark) {
      missingSubjects += 1;
      continue;
    }

    recordedSubjects += 1;

    if (mark.isAbsent) {
      absentSubjects += 1;
      failedSubjects += 1;
      continue;
    }

    obtainedMarks += mark.marksObtained;

    if (mark.marksObtained < schedule.passingMarks) {
      failedSubjects += 1;
    }
  }

  const percentage =
    totalMarks > 0 ? roundPercentage((obtainedMarks / totalMarks) * 100) : 0;

  let status: ExamResultStatus = "pass";

  if (schedules.length === 0 || missingSubjects > 0) {
    status = "incomplete";
  } else if (failedSubjects > 0) {
    status = "fail";
  }

  const band =
    status === "incomplete"
      ? null
      : findGradeBand(percentage, gradeBands);

  return {
    totalMarks,
    obtainedMarks,
    percentage,
    grade: band?.grade ?? null,
    gradePoint: band?.gradePoint ?? null,
    status,
    totalSubjects: schedules.length,
    recordedSubjects,
    absentSubjects,
    failedSubjects,
    missingSubjects,
  };
}
