import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import { getReportCardsWorkspace } from "@/lib/results/report-cards";
import type { UserRole } from "@/lib/db/schema/auth";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const PARENT_USER_ID = "33333333-3333-4333-8333-333333333333";
const STUDENT_USER_ID = "44444444-4444-4444-8444-444444444444";
const TEACHER_USER_ID = "55555555-5555-4555-8555-555555555555";
const STAFF_USER_ID = "66666666-6666-4666-8666-666666666666";
const EXAM_ID = "77777777-7777-4777-8777-777777777777";
const OTHER_EXAM_ID = "88888888-8888-4888-8888-888888888888";
const CLASS_ID = "99999999-9999-4999-8999-999999999999";
const OTHER_CLASS_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SECTION_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OTHER_SECTION_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const STUDENT_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const SIBLING_STUDENT_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const TEACHER_ID = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const RESULT_ID = "12121212-1212-4121-8121-121212121212";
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
    chain.innerJoin = vi.fn(
      (table: Parameters<typeof getTableName>[0], condition?: unknown) => {
        record.joinTables.push(getTableName(table));
        if (condition) {
          record.conditions.push(condition);
        }
        return chain;
      },
    );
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

function studentRow(overrides: Record<string, unknown> = {}) {
  return {
    id: STUDENT_ID,
    name: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    status: "active",
    classId: CLASS_ID,
    sectionId: SECTION_ID,
    className: "Grade 6",
    sectionName: "A",
    ...overrides,
  };
}

function examRow(overrides: Record<string, unknown> = {}) {
  return {
    id: EXAM_ID,
    name: "Midterm Examination",
    status: "completed",
    startDate: "2026-10-05",
    endDate: "2026-10-15",
    academicSessionName: "2026-2027",
    ...overrides,
  };
}

function resultRow(overrides: Record<string, unknown> = {}) {
  return {
    id: RESULT_ID,
    totalMarks: 200,
    obtainedMarks: 160,
    percentage: 80,
    grade: "A+",
    gradePoint: 4,
    status: "pass",
    publicationStatus: "published",
    publishedAt: PUBLISHED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

function markRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "mark-1",
    subjectName: "Mathematics",
    subjectCode: "MATH",
    examDate: "2026-10-06",
    maxMarks: 100,
    passingMarks: 33,
    marksObtained: 85,
    isAbsent: false,
    remarks: null,
    ...overrides,
  };
}

function summaryRow(overrides: Record<string, unknown> = {}) {
  return {
    resultId: RESULT_ID,
    studentId: STUDENT_ID,
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    className: "Grade 6",
    sectionName: "A",
    totalMarks: 200,
    obtainedMarks: 160,
    percentage: 80,
    grade: "A+",
    gradePoint: 4,
    status: "pass",
    publicationStatus: "published",
    publishedAt: PUBLISHED_AT,
    ...overrides,
  };
}

describe("report card queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid identifiers and invalid learner accounts without querying", async () => {
    for (const role of [
      "admin",
      "teacher",
      "student",
      "parent",
    ] as const satisfies readonly UserRole[]) {
      const workspace = await getReportCardsWorkspace(
        "not-a-school",
        { id: STAFF_USER_ID, role },
      );

      expect(workspace.reportCard).toBeNull();
      expect(workspace.exams).toEqual([]);
      expect(workspace.students).toEqual([]);
    }

    await expect(
      getReportCardsWorkspace(SCHOOL_ID, {
        id: "not-a-uuid",
        role: "student",
      }),
    ).resolves.toMatchObject({
      mode: "self",
      exams: [],
      students: [],
      reportCard: null,
    });
    expect(dbSelect).not.toHaveBeenCalled();

    const records = setupSelects([[]]);
    await expect(
      getReportCardsWorkspace(SCHOOL_ID, {
        id: "not-a-uuid",
        role: "parent",
      }),
    ).resolves.toMatchObject({
      mode: "linked_children",
      reportCard: null,
    });
    expect(records).toHaveLength(0);
  });

  it("loads only the student's own published report card and subject marks", async () => {
    const records = setupSelects([
      [studentRow()],
      [examRow()],
      [resultRow()],
      [markRow()],
    ]);

    const workspace = await getReportCardsWorkspace(
      SCHOOL_ID,
      { id: STUDENT_USER_ID, role: "student" },
      { examId: EXAM_ID, studentId: STUDENT_ID },
    );

    expect(workspace.mode).toBe("self");
    expect(workspace.students).toEqual([
      {
        id: STUDENT_ID,
        name: "Sara Khan",
        admissionNumber: "ADM-2026-0001",
        status: "active",
        className: "Grade 6",
        sectionName: "A",
      },
    ]);
    expect(workspace.selectedExam?.id).toBe(EXAM_ID);
    expect(workspace.selectedStudent?.id).toBe(STUDENT_ID);
    expect(workspace.reportCard).toMatchObject({
      resultId: RESULT_ID,
      examId: EXAM_ID,
      studentId: STUDENT_ID,
      publicationStatus: "published",
      percentage: 80,
      grade: "A+",
      subjects: [
        {
          subjectName: "Mathematics",
          subjectCode: "MATH",
          marksObtained: 85,
        },
      ],
    });
    expect(workspace.results).toEqual([]);

    expect(records).toHaveLength(4);
    expect(records[0]?.fromTable).toBe("students");
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_USER_ID]),
    );

    expect(records[1]?.fromTable).toBe("exam_results");
    expect(records[1]?.joinTables).toEqual(
      expect.arrayContaining(["exams", "academic_sessions"]),
    );
    expect(conditionParams(records[1]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID, "published"]),
    );

    expect(records[2]?.fromTable).toBe("exam_results");
    expect(conditionParams(records[2]!)).toEqual(
      expect.arrayContaining([
        SCHOOL_ID,
        EXAM_ID,
        STUDENT_ID,
        "published",
      ]),
    );

    expect(records[3]?.fromTable).toBe("marks");
    expect(records[3]?.joinTables).toEqual(
      expect.arrayContaining(["exam_schedules", "subjects"]),
    );
    expect(conditionParams(records[3]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID, EXAM_ID]),
    );

    for (const record of records) {
      expect(conditionParams(record)).not.toContain(OTHER_SCHOOL_ID);
    }
  });

  it("denies a student requesting another student's report card", async () => {
    const records = setupSelects([[studentRow()]]);

    const workspace = await getReportCardsWorkspace(
      SCHOOL_ID,
      { id: STUDENT_USER_ID, role: "student" },
      { studentId: SIBLING_STUDENT_ID },
    );

    expect(workspace.hasUnavailableSelection).toBe(true);
    expect(workspace.selectedStudent).toBeNull();
    expect(workspace.reportCard).toBeNull();
    expect(workspace.students).toEqual([]);
    expect(workspace.exams).toEqual([]);
    expect(records).toHaveLength(1);
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_USER_ID]),
    );
    expect(conditionParams(records[0]!)).not.toContain(
      SIBLING_STUDENT_ID,
    );
  });

  it("does not expose an unpublished exam requested by a student", async () => {
    const records = setupSelects([[studentRow()], [examRow()]]);

    const workspace = await getReportCardsWorkspace(
      SCHOOL_ID,
      { id: STUDENT_USER_ID, role: "student" },
      { examId: OTHER_EXAM_ID },
    );

    expect(workspace.hasUnavailableSelection).toBe(true);
    expect(workspace.selectedExam).toBeNull();
    expect(workspace.reportCard).toBeNull();
    expect(records).toHaveLength(2);
    expect(conditionParams(records[1]!)).toContain("published");
    expect(conditionParams(records[1]!)).not.toContain("draft");
  });

  it("does not expose an unpublished exam requested by a parent", async () => {
    const records = setupSelects([[studentRow()], []]);

    const workspace = await getReportCardsWorkspace(
      SCHOOL_ID,
      { id: PARENT_USER_ID, role: "parent" },
      { examId: OTHER_EXAM_ID },
    );

    expect(workspace.hasUnavailableSelection).toBe(true);
    expect(workspace.selectedStudent?.id).toBe(STUDENT_ID);
    expect(workspace.selectedExam).toBeNull();
    expect(workspace.reportCard).toBeNull();
    expect(workspace.exams).toEqual([]);
    expect(records).toHaveLength(2);
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, PARENT_USER_ID]),
    );
    expect(conditionParams(records[1]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID, "published"]),
    );
    expect(conditionParams(records[1]!)).not.toContain("draft");
  });

  it("loads a parent's linked child report card and publishes only official results", async () => {
    const records = setupSelects([
      [studentRow()],
      [examRow()],
      [resultRow()],
      [markRow()],
    ]);

    const workspace = await getReportCardsWorkspace(
      SCHOOL_ID,
      { id: PARENT_USER_ID, role: "parent" },
      { examId: EXAM_ID, studentId: STUDENT_ID },
    );

    expect(workspace.mode).toBe("linked_children");
    expect(workspace.selectedStudent?.id).toBe(STUDENT_ID);
    expect(workspace.reportCard).toMatchObject({
      resultId: RESULT_ID,
      studentId: STUDENT_ID,
      publicationStatus: "published",
    });

    expect(records[0]?.fromTable).toBe("student_parents");
    expect(records[0]?.joinTables).toEqual(
      expect.arrayContaining([
        "parents",
        "students",
        "users",
        "classes",
        "sections",
      ]),
    );
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, PARENT_USER_ID]),
    );
    expect(conditionParams(records[1]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID, "published"]),
    );
    expect(conditionParams(records[2]!)).toEqual(
      expect.arrayContaining([
        SCHOOL_ID,
        EXAM_ID,
        STUDENT_ID,
        "published",
      ]),
    );
    for (const record of records) {
      expect(conditionParams(record)).not.toContain(OTHER_SCHOOL_ID);
    }
  });

  it("denies a parent requesting an unlinked child's report card", async () => {
    const records = setupSelects([[studentRow()]]);

    const workspace = await getReportCardsWorkspace(
      SCHOOL_ID,
      { id: PARENT_USER_ID, role: "parent" },
      { studentId: SIBLING_STUDENT_ID },
    );

    expect(workspace.hasUnavailableSelection).toBe(true);
    expect(workspace.selectedStudent).toBeNull();
    expect(workspace.reportCard).toBeNull();
    expect(workspace.students).toHaveLength(1);
    expect(workspace.students[0]?.id).toBe(STUDENT_ID);
    expect(workspace.exams).toEqual([]);
    expect(records).toHaveLength(1);
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, PARENT_USER_ID]),
    );
    expect(conditionParams(records[0]!)).not.toContain(
      SIBLING_STUDENT_ID,
    );
  });

  it.each(["admin", "super_admin"] as const)(
    "loads school-scoped draft and published results for %s",
    async (role) => {
      const records = setupSelects([
        [studentRow()],
        [examRow()],
        [resultRow({ publicationStatus: "draft", publishedAt: null })],
        [markRow()],
        [
          summaryRow({
            publicationStatus: "draft",
            publishedAt: null,
          }),
          summaryRow({
            resultId: "34343434-3434-4343-8343-343434343434",
            studentId: SIBLING_STUDENT_ID,
            studentName: "Omar Khan",
          }),
        ],
      ]);

      const workspace = await getReportCardsWorkspace(
        SCHOOL_ID,
        { id: STAFF_USER_ID, role },
        { examId: EXAM_ID, studentId: STUDENT_ID },
      );

      expect(workspace.mode).toBe("school");
      expect(workspace.reportCard?.publicationStatus).toBe("draft");
      expect(workspace.results).toHaveLength(2);
      expect(workspace.results.map((row) => row.publicationStatus)).toEqual([
        "draft",
        "published",
      ]);

      expect(records).toHaveLength(5);
      expect(records[0]?.fromTable).toBe("students");
      expect(conditionParams(records[0]!)).toContain(SCHOOL_ID);
      expect(records[1]?.fromTable).toBe("exams");
      expect(conditionParams(records[1]!)).toContain(SCHOOL_ID);
      expect(records[2]?.fromTable).toBe("exam_results");
      expect(conditionParams(records[2]!)).toEqual(
        expect.arrayContaining([SCHOOL_ID, EXAM_ID, STUDENT_ID]),
      );
      expect(conditionParams(records[2]!)).not.toContain("published");
      expect(conditionParams(records[2]!)).not.toContain("draft");
      expect(records[4]?.fromTable).toBe("exam_results");
      expect(conditionParams(records[4]!)).toEqual(
        expect.arrayContaining([SCHOOL_ID, EXAM_ID]),
      );
      expect(conditionParams(records[4]!)).not.toContain("published");
      expect(conditionParams(records[4]!)).not.toContain("draft");
    },
  );

  it("keeps report card selections and results scoped to the active school", async () => {
    const records = setupSelects([
      [studentRow()],
      [examRow()],
      [summaryRow()],
    ]);

    const workspace = await getReportCardsWorkspace(
      SCHOOL_ID,
      { id: STAFF_USER_ID, role: "admin" },
      { examId: EXAM_ID, studentId: OTHER_SCHOOL_ID },
    );

    expect(workspace.hasUnavailableSelection).toBe(true);
    expect(workspace.selectedStudent).toBeNull();
    expect(workspace.reportCard).toBeNull();
    expect(workspace.results).toHaveLength(1);
    expect(records).toHaveLength(3);

    for (const record of records) {
      const params = conditionParams(record);
      expect(params).toContain(SCHOOL_ID);
      expect(params).not.toContain(OTHER_SCHOOL_ID);
    }
  });

  it("limits accounts users to published school-scoped report cards", async () => {
    const records = setupSelects([
      [studentRow()],
      [examRow()],
      [resultRow()],
      [markRow()],
      [summaryRow()],
    ]);

    const workspace = await getReportCardsWorkspace(
      SCHOOL_ID,
      { id: STAFF_USER_ID, role: "accounts" },
      { examId: EXAM_ID, studentId: STUDENT_ID },
    );

    expect(workspace.mode).toBe("school");
    expect(workspace.reportCard?.publicationStatus).toBe("published");
    expect(workspace.results).toHaveLength(1);
    expect(conditionParams(records[2]!)).toContain("published");
    expect(conditionParams(records[4]!)).toContain("published");
  });

  it("scopes teacher draft visibility to assigned subject sections while allowing published school results", async () => {
    const records = setupSelects([
      [{ id: TEACHER_ID }],
      [],
      [{ classId: CLASS_ID, sectionId: SECTION_ID }],
      [studentRow()],
      [examRow()],
      [resultRow({ publicationStatus: "draft", publishedAt: null })],
      [markRow()],
      [summaryRow({ publicationStatus: "draft", publishedAt: null })],
    ]);

    const workspace = await getReportCardsWorkspace(
      SCHOOL_ID,
      { id: TEACHER_USER_ID, role: "teacher" },
      { examId: EXAM_ID, studentId: STUDENT_ID },
    );

    expect(workspace.reportCard?.publicationStatus).toBe("draft");
    expect(records).toHaveLength(8);
    expect(records[0]?.fromTable).toBe("teachers");
    expect(records[1]?.fromTable).toBe("class_assignments");
    expect(records[2]?.fromTable).toBe("teacher_assignments");
    expect(conditionParams(records[5]!)).not.toContain("published");
    expect(conditionParams(records[7]!)).toEqual(
      expect.arrayContaining([
        "published",
        "draft",
        CLASS_ID,
        SECTION_ID,
      ]),
    );
  });

  it("does not show drafts to teachers for sections outside their assignment", async () => {
    const records = setupSelects([
      [{ id: TEACHER_ID }],
      [],
      [{ classId: CLASS_ID, sectionId: SECTION_ID }],
      [
        studentRow({
          classId: OTHER_CLASS_ID,
          sectionId: OTHER_SECTION_ID,
          className: "Grade 7",
          sectionName: "B",
        }),
      ],
      [examRow()],
      [],
      [],
    ]);

    const workspace = await getReportCardsWorkspace(
      SCHOOL_ID,
      { id: TEACHER_USER_ID, role: "teacher" },
      { examId: EXAM_ID, studentId: STUDENT_ID },
    );

    expect(workspace.reportCard).toBeNull();
    expect(workspace.results).toEqual([]);
    expect(conditionParams(records[5]!)).toContain("published");
    expect(conditionParams(records[6]!)).toEqual(
      expect.arrayContaining(["published", "draft", CLASS_ID, SECTION_ID]),
    );
  });

  it("allows a class teacher to view drafts for the assigned class section", async () => {
    const records = setupSelects([
      [{ id: TEACHER_ID }],
      [{ classId: CLASS_ID, sectionId: SECTION_ID }],
      [],
      [studentRow()],
      [examRow()],
      [resultRow({ publicationStatus: "draft", publishedAt: null })],
      [markRow()],
      [summaryRow({ publicationStatus: "draft", publishedAt: null })],
    ]);

    const workspace = await getReportCardsWorkspace(
      SCHOOL_ID,
      { id: TEACHER_USER_ID, role: "class_teacher" },
      { examId: EXAM_ID, studentId: STUDENT_ID },
    );

    expect(workspace.reportCard?.publicationStatus).toBe("draft");
    expect(conditionParams(records[5]!)).not.toContain("published");
    expect(conditionParams(records[7]!)).toEqual(
      expect.arrayContaining(["published", "draft", CLASS_ID, SECTION_ID]),
    );
  });

  it("supports read-only guest preview report cards in the preview school", async () => {
    const records = setupSelects([
      [studentRow()],
      [examRow()],
      [resultRow()],
      [markRow()],
      [summaryRow()],
    ]);

    const workspace = await getReportCardsWorkspace(
      SCHOOL_ID,
      { id: "guest-user", role: "admin", isGuest: true },
      { examId: EXAM_ID, studentId: STUDENT_ID },
    );

    expect(workspace.mode).toBe("school");
    expect(workspace.reportCard?.resultId).toBe(RESULT_ID);
    expect(workspace.results).toHaveLength(1);
    expect(records).toHaveLength(5);
  });
});
