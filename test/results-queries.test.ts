import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import { getResultsWorkspace } from "@/lib/results/queries";
import type { UserRole } from "@/lib/db/schema/auth";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const TEACHER_ID = "44444444-4444-4444-8444-444444444444";
const EXAM_ID = "55555555-5555-4555-8555-555555555555";
const OTHER_EXAM_ID = "66666666-6666-4666-8666-666666666666";
const CLASS_ID = "77777777-7777-4777-8777-777777777777";
const OTHER_CLASS_ID = "88888888-8888-4888-8888-888888888888";
const SECTION_ID = "99999999-9999-4999-8999-999999999999";
const OTHER_SECTION_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SUBJECT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const STUDENT_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const RESULT_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const PUBLISHED_AT = new Date("2026-10-12T10:30:00.000Z");
const UPDATED_AT = new Date("2026-10-12T10:00:00.000Z");

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

type QueryRecord = {
  fromTable: string | null;
  joinTables: string[];
  conditions: unknown[];
  orderByCalls: number;
  limitCalls: number;
};

function conditionParams(record: QueryRecord): unknown[] {
  return record.conditions.flatMap((condition) => paramsOf(condition));
}

function setupSelects(results: unknown[][]) {
  const queue = [...results];
  const records: QueryRecord[] = [];

  dbSelect.mockImplementation(() => {
    const record: QueryRecord = {
      fromTable: null,
      joinTables: [],
      conditions: [],
      orderByCalls: 0,
      limitCalls: 0,
    };
    records.push(record);
    const rows = queue.shift() ?? [];
    const resolved = Promise.resolve(rows);

    const chain: Record<string, unknown> = {};
    chain.from = vi.fn((table: Parameters<typeof getTableName>[0]) => {
      record.fromTable = getTableName(table);
      return chain;
    });
    chain.innerJoin = vi.fn(() => chain);
    chain.leftJoin = vi.fn(
      (table: Parameters<typeof getTableName>[0], condition?: unknown) => {
        record.joinTables.push(getTableName(table));
        if (condition) {
          record.conditions.push(condition);
        }
        return chain;
      },
    );
    chain.where = vi.fn((condition?: unknown) => {
      if (condition) {
        record.conditions.push(condition);
      }
      return chain;
    });
    chain.orderBy = vi.fn(() => {
      record.orderByCalls += 1;
      return resolved;
    });
    chain.limit = vi.fn(() => {
      record.limitCalls += 1;
      return resolved;
    });
    chain.then = resolved.then.bind(resolved);

    return chain;
  });

  return records;
}

function examRow(overrides: Record<string, unknown> = {}) {
  return {
    id: EXAM_ID,
    name: "Midterm Examination",
    status: "completed",
    academicSessionName: "2026-2027",
    startDate: "2026-10-05",
    endDate: "2026-10-15",
    ...overrides,
  };
}

function sectionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: SECTION_ID,
    classId: CLASS_ID,
    className: "Grade 6",
    name: "A",
    ...overrides,
  };
}

function scheduleRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "schedule-1",
    subjectId: SUBJECT_ID,
    subjectName: "Mathematics",
    subjectCode: "MATH",
    examDate: "2026-10-06",
    maxMarks: 100,
    passingMarks: 33,
    ...overrides,
  };
}

function studentRow(overrides: Record<string, unknown> = {}) {
  return {
    id: STUDENT_ID,
    userId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    name: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    resultId: null,
    resultTotalMarks: null,
    resultObtainedMarks: null,
    resultPercentage: null,
    resultGrade: null,
    resultGradePoint: null,
    resultStatus: null,
    resultPublicationStatus: null,
    resultPublishedAt: null,
    resultPublishedById: null,
    resultUpdatedAt: null,
    ...overrides,
  };
}

function emptyWorkspace() {
  return {
    exams: [],
    sections: [],
    selectedExam: null,
    selectedSection: null,
    schedules: [],
    students: [],
    gradingScaleName: null,
    hasUnavailableSelection: false,
    canPublishSelected: false,
    hasPublishedResults: false,
  };
}

describe("results queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid identifiers and non-staff roles without querying", async () => {
    await expect(
      getResultsWorkspace("not-a-school", { id: USER_ID, role: "admin" }),
    ).resolves.toEqual(emptyWorkspace());

    for (const role of [
      "accounts",
      "student",
      "parent",
    ] as const satisfies readonly UserRole[]) {
      await expect(
        getResultsWorkspace(SCHOOL_ID, { id: USER_ID, role }),
      ).resolves.toEqual(emptyWorkspace());
    }

    expect(dbSelect).not.toHaveBeenCalled();
  });

  it.each(["admin", "super_admin"] as const)(
    "loads the full school workspace with draft and published results for %s",
    async (role) => {
      const records = setupSelects([
        [examRow(), examRow({ id: OTHER_EXAM_ID, name: "Final" })],
        [
          sectionRow(),
          sectionRow({
            id: OTHER_SECTION_ID,
            classId: OTHER_CLASS_ID,
            className: "Grade 7",
            name: "B",
          }),
        ],
        [scheduleRow()],
        [
          studentRow({
            resultId: RESULT_ID,
            resultTotalMarks: 200,
            resultObtainedMarks: 160,
            resultPercentage: 80,
            resultGrade: "A+",
            resultGradePoint: 4,
            resultStatus: "pass",
            resultPublicationStatus: "published",
            resultPublishedAt: PUBLISHED_AT,
            resultPublishedById: USER_ID,
            resultUpdatedAt: UPDATED_AT,
          }),
        ],
        [{ id: "scale-1", name: "Percentage Grading Scale" }],
      ]);

      const workspace = await getResultsWorkspace(
        SCHOOL_ID,
        { id: USER_ID, role },
        { examId: EXAM_ID, sectionId: SECTION_ID },
      );

      expect(workspace.hasUnavailableSelection).toBe(false);
      expect(workspace.exams).toHaveLength(2);
      expect(workspace.sections).toHaveLength(2);
      expect(workspace.selectedExam).toEqual(examRow());
      expect(workspace.selectedSection).toEqual(sectionRow());
      expect(workspace.schedules).toEqual([scheduleRow()]);
      expect(workspace.students).toEqual([
        {
          id: STUDENT_ID,
          userId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
          name: "Sara Khan",
          admissionNumber: "ADM-2026-0001",
          result: {
            id: RESULT_ID,
            totalMarks: 200,
            obtainedMarks: 160,
            percentage: 80,
            grade: "A+",
            gradePoint: 4,
            status: "pass",
            publicationStatus: "published",
            publishedAt: "2026-10-12T10:30:00.000Z",
            publishedById: USER_ID,
            updatedAt: "2026-10-12T10:00:00.000Z",
          },
        },
      ]);
      expect(workspace.gradingScaleName).toBe("Percentage Grading Scale");
      expect(workspace.canPublishSelected).toBe(true);
      expect(workspace.hasPublishedResults).toBe(true);

      expect(records).toHaveLength(5);
      expect(records[0]?.fromTable).toBe("exams");
      expect(records[1]?.fromTable).toBe("sections");
      expect(records[2]?.fromTable).toBe("exam_schedules");
      expect(records[3]?.fromTable).toBe("students");
      expect(records[3]?.joinTables).toEqual(["exam_results"]);
      expect(records[4]?.fromTable).toBe("grading_scales");

      for (const record of records) {
        expect(conditionParams(record)).toContain(SCHOOL_ID);
        expect(conditionParams(record)).not.toContain(OTHER_SCHOOL_ID);
      }
      expect(conditionParams(records[2]!)).toEqual(
        expect.arrayContaining([SCHOOL_ID, EXAM_ID, CLASS_ID]),
      );
      expect(conditionParams(records[3]!)).toEqual(
        expect.arrayContaining([SCHOOL_ID, CLASS_ID, SECTION_ID, EXAM_ID]),
      );
    },
  );

  it("restricts subject teachers to assigned sections and prevents publication", async () => {
    const records = setupSelects([
      [{ id: TEACHER_ID }],
      [],
      [{ classId: CLASS_ID, sectionId: SECTION_ID }],
      [examRow()],
      [
        sectionRow(),
        sectionRow({
          id: OTHER_SECTION_ID,
          classId: OTHER_CLASS_ID,
          className: "Grade 7",
          name: "B",
        }),
      ],
      [scheduleRow()],
      [studentRow()],
      [],
    ]);

    const workspace = await getResultsWorkspace(SCHOOL_ID, {
      id: USER_ID,
      role: "teacher",
    });

    expect(records.map((record) => record.fromTable)).toEqual([
      "teachers",
      "class_assignments",
      "teacher_assignments",
      "exams",
      "sections",
      "exam_schedules",
      "students",
      "grading_scales",
    ]);
    expect(workspace.sections).toEqual([sectionRow()]);
    expect(workspace.selectedSection).toEqual(sectionRow());
    expect(workspace.canPublishSelected).toBe(false);
    expect(workspace.hasPublishedResults).toBe(false);
  });

  it("flags unavailable selections and falls back to the first section", async () => {
    setupSelects([
      [examRow()],
      [sectionRow()],
    ]);

    const workspace = await getResultsWorkspace(
      SCHOOL_ID,
      { id: USER_ID, role: "admin" },
      { examId: OTHER_EXAM_ID, sectionId: OTHER_SECTION_ID },
    );

    expect(workspace.selectedExam).toBeNull();
    expect(workspace.selectedSection).toEqual(sectionRow());
    expect(workspace.hasUnavailableSelection).toBe(true);
    expect(workspace.students).toEqual([]);
  });

  it("returns an empty workspace when a teacher has no staff profile", async () => {
    const records = setupSelects([[]]);

    await expect(
      getResultsWorkspace(SCHOOL_ID, { id: USER_ID, role: "teacher" }),
    ).resolves.toEqual(emptyWorkspace());
    expect(records).toHaveLength(1);
  });

  it("allows guest preview to read the workspace without publishing", async () => {
    setupSelects([
      [examRow()],
      [sectionRow()],
      [scheduleRow()],
      [studentRow()],
      [],
    ]);

    const workspace = await getResultsWorkspace(SCHOOL_ID, {
      id: USER_ID,
      role: "admin",
      isGuest: true,
    });

    expect(workspace.selectedExam).toEqual(examRow());
    expect(workspace.selectedSection).toEqual(sectionRow());
    expect(workspace.canPublishSelected).toBe(true);
  });
});
