import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import { getMarksWorkspace } from "@/lib/marks/queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const TEACHER_ID = "44444444-4444-4444-8444-444444444444";
const EXAM_ID = "55555555-5555-4555-8555-555555555555";
const SCHEDULE_ID = "66666666-6666-4666-8666-666666666666";
const OTHER_SCHEDULE_ID = "77777777-7777-4777-8777-777777777777";
const CLASS_ID = "88888888-8888-4888-8888-888888888888";
const SECTION_ID = "99999999-9999-4999-8999-999999999999";
const OTHER_SECTION_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SUBJECT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OTHER_SUBJECT_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const STUDENT_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const MARK_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const UPDATED_AT = new Date("2026-10-08T09:30:00.000Z");

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

type QueryRecord = {
  fromTable: string | null;
  joinTables: string[];
  joinConditions: unknown[];
  conditions: unknown[];
  orderByCalls: number;
};

function conditionParams(record: QueryRecord): unknown[] {
  return [...record.joinConditions, ...record.conditions].flatMap(
    (condition) => paramsOf(condition),
  );
}

function setupSelects(results: unknown[][]) {
  const queue = [...results];
  const records: QueryRecord[] = [];

  dbSelect.mockImplementation(() => {
    const record: QueryRecord = {
      fromTable: null,
      joinTables: [],
      joinConditions: [],
      conditions: [],
      orderByCalls: 0,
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
          record.joinConditions.push(condition);
        }
        return chain;
      },
    );
    chain.leftJoin = vi.fn(
      (table: Parameters<typeof getTableName>[0], condition?: unknown) => {
        record.joinTables.push(getTableName(table));
        if (condition) {
          record.joinConditions.push(condition);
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
    chain.limit = vi.fn(() => resolved);
    chain.orderBy = vi.fn(() => {
      record.orderByCalls += 1;
      return resolved;
    });
    chain.then = resolved.then.bind(resolved);

    return chain;
  });

  return records;
}

function scheduleRow(overrides: Record<string, unknown> = {}) {
  return {
    id: SCHEDULE_ID,
    examId: EXAM_ID,
    examName: "Midterm Examination",
    examStatus: "scheduled",
    examDate: "2026-10-06",
    classId: CLASS_ID,
    className: "Grade 6",
    subjectId: SUBJECT_ID,
    subjectName: "Mathematics",
    subjectCode: "MATH",
    maxMarks: 100,
    passingMarks: 33,
    ...overrides,
  };
}

function sectionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: SECTION_ID,
    classId: CLASS_ID,
    name: "A",
    className: "Grade 6",
    ...overrides,
  };
}

function rosterRow(overrides: Record<string, unknown> = {}) {
  return {
    id: STUDENT_ID,
    userId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
    name: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    markId: null,
    marksObtained: null,
    isAbsent: null,
    remarks: null,
    enteredById: null,
    updatedAt: null,
    ...overrides,
  };
}

function emptyWorkspace() {
  return {
    schedules: [],
    selectedSchedule: null,
    sections: [],
    selectedSection: null,
    roster: [],
    hasUnavailableSelection: false,
    resultsPublished: false,
  };
}

describe("marks queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid identifiers and unsupported roles without querying", async () => {
    await expect(
      getMarksWorkspace("not-a-school", { id: USER_ID, role: "admin" }),
    ).resolves.toEqual(emptyWorkspace());
    await expect(
      getMarksWorkspace(SCHOOL_ID, { id: "not-a-user", role: "teacher" }),
    ).resolves.toEqual(emptyWorkspace());
    await expect(
      getMarksWorkspace(SCHOOL_ID, {
        id: "not-a-user",
        role: "class_teacher",
      }),
    ).resolves.toEqual(emptyWorkspace());

    for (const role of ["accounts", "student", "parent"] as const) {
      await expect(
        getMarksWorkspace(SCHOOL_ID, { id: USER_ID, role }),
      ).resolves.toEqual(emptyWorkspace());
    }

    expect(dbSelect).not.toHaveBeenCalled();
  });

  it.each(["admin", "super_admin"] as const)(
    "loads the full active-school marks workspace for %s",
    async (role) => {
      const records = setupSelects([
        [scheduleRow()],
        [sectionRow()],
        [
          rosterRow({
            markId: MARK_ID,
            marksObtained: 82.5,
            isAbsent: false,
            remarks: "Well done",
            enteredById: USER_ID,
            updatedAt: UPDATED_AT,
          }),
          rosterRow({
            id: "11111111-1111-4111-8111-111111111111",
            name: "Omar Khan",
            admissionNumber: "ADM-2026-0002",
          }),
        ],
      ]);

      const workspace = await getMarksWorkspace(
        SCHOOL_ID,
        { id: USER_ID, role },
        { scheduleId: SCHEDULE_ID, sectionId: SECTION_ID },
      );

      expect(workspace.hasUnavailableSelection).toBe(false);
      expect(workspace.schedules).toEqual([scheduleRow()]);
      expect(workspace.selectedSchedule).toEqual(scheduleRow());
      expect(workspace.sections).toEqual([sectionRow()]);
      expect(workspace.selectedSection).toEqual(sectionRow());
      expect(workspace.roster).toEqual([
        {
          id: STUDENT_ID,
          userId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
          name: "Sara Khan",
          admissionNumber: "ADM-2026-0001",
          mark: {
            id: MARK_ID,
            marksObtained: 82.5,
            isAbsent: false,
            remarks: "Well done",
            enteredById: USER_ID,
            updatedAt: "2026-10-08T09:30:00.000Z",
          },
        },
        {
          id: "11111111-1111-4111-8111-111111111111",
          userId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
          name: "Omar Khan",
          admissionNumber: "ADM-2026-0002",
          mark: null,
        },
      ]);

      expect(records).toHaveLength(4);
      expect(workspace.resultsPublished).toBe(false);
      expect(records[0]?.fromTable).toBe("exam_schedules");
      expect(records[0]?.joinTables).toEqual([
        "exams",
        "classes",
        "subjects",
      ]);
      expect(records[0]?.orderByCalls).toBe(1);
      expect(conditionParams(records[0]!)).toContain(SCHOOL_ID);
      expect(conditionParams(records[0]!)).not.toContain(OTHER_SCHOOL_ID);

      expect(records[1]?.fromTable).toBe("sections");
      expect(records[1]?.joinTables).toEqual(["classes"]);
      expect(conditionParams(records[1]!)).toEqual(
        expect.arrayContaining([SCHOOL_ID, CLASS_ID]),
      );

      expect(records[2]?.fromTable).toBe("students");
      expect(records[2]?.joinTables).toEqual(["users", "marks"]);
      expect(conditionParams(records[2]!)).toEqual(
        expect.arrayContaining([SCHOOL_ID, CLASS_ID, SECTION_ID, SCHEDULE_ID]),
      );

      expect(records[3]?.fromTable).toBe("exam_results");
      expect(records[3]?.joinTables).toEqual(["students"]);
      expect(conditionParams(records[3]!)).toEqual(
        expect.arrayContaining([
          SCHOOL_ID,
          EXAM_ID,
          CLASS_ID,
          SECTION_ID,
          "published",
        ]),
      );
      expect(conditionParams(records[3]!)).not.toContain(OTHER_SCHOOL_ID);
    },
  );

  it("restricts subject teachers to assigned class, subject, and sections", async () => {
    const records = setupSelects([
      [{ id: TEACHER_ID }],
      [],
      [{ classId: CLASS_ID, subjectId: SUBJECT_ID, sectionId: SECTION_ID }],
      [
        scheduleRow(),
        scheduleRow({
          id: OTHER_SCHEDULE_ID,
          subjectId: OTHER_SUBJECT_ID,
          subjectName: "English",
          subjectCode: "ENG",
        }),
      ],
      [sectionRow()],
      [],
      [],
    ]);

    const workspace = await getMarksWorkspace(SCHOOL_ID, {
      id: USER_ID,
      role: "teacher",
    });

    expect(records).toHaveLength(7);
    expect(records[0]?.fromTable).toBe("teachers");
    expect(records[1]?.fromTable).toBe("class_assignments");
    expect(records[2]?.fromTable).toBe("teacher_assignments");
    expect(conditionParams(records[2]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, TEACHER_ID]),
    );

    expect(workspace.schedules).toEqual([scheduleRow()]);
    expect(workspace.selectedSchedule).toEqual(scheduleRow());
    expect(workspace.selectedSection).toEqual(sectionRow());
    expect(workspace.hasUnavailableSelection).toBe(false);
    expect(conditionParams(records[3]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, CLASS_ID]),
    );
    expect(conditionParams(records[4]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, CLASS_ID, SECTION_ID]),
    );
  });

  it("lets class teachers access any subject in their assigned class section", async () => {
    setupSelects([
      [{ id: TEACHER_ID }],
      [{ classId: CLASS_ID, sectionId: SECTION_ID }],
      [],
      [
        scheduleRow({
          subjectId: OTHER_SUBJECT_ID,
          subjectName: "English",
          subjectCode: "ENG",
        }),
      ],
      [sectionRow()],
      [],
      [],
    ]);

    const workspace = await getMarksWorkspace(
      SCHOOL_ID,
      { id: USER_ID, role: "class_teacher" },
      { scheduleId: SCHEDULE_ID },
    );

    expect(workspace.selectedSchedule?.subjectId).toBe(OTHER_SUBJECT_ID);
    expect(workspace.selectedSection).toEqual(sectionRow());
  });

  it("returns no workspace when a teacher has no staff profile", async () => {
    const records = setupSelects([[]]);

    await expect(
      getMarksWorkspace(SCHOOL_ID, { id: USER_ID, role: "teacher" }),
    ).resolves.toEqual(emptyWorkspace());
    expect(records).toHaveLength(1);
  });

  it("flags an unavailable requested schedule without loading sections", async () => {
    const records = setupSelects([[scheduleRow()]]);

    const workspace = await getMarksWorkspace(
      SCHOOL_ID,
      { id: USER_ID, role: "admin" },
      { scheduleId: OTHER_SCHEDULE_ID, sectionId: SECTION_ID },
    );

    expect(records).toHaveLength(1);
    expect(workspace.schedules).toEqual([scheduleRow()]);
    expect(workspace.selectedSchedule).toBeNull();
    expect(workspace.sections).toEqual([]);
    expect(workspace.selectedSection).toBeNull();
    expect(workspace.roster).toEqual([]);
    expect(workspace.hasUnavailableSelection).toBe(true);
  });

  it("falls back to the first available section when the requested one is unavailable", async () => {
    setupSelects([[scheduleRow()], [sectionRow()], [], []]);

    const workspace = await getMarksWorkspace(
      SCHOOL_ID,
      { id: USER_ID, role: "admin" },
      { scheduleId: SCHEDULE_ID, sectionId: OTHER_SECTION_ID },
    );

    expect(workspace.selectedSchedule).toEqual(scheduleRow());
    expect(workspace.selectedSection).toEqual(sectionRow());
    expect(workspace.hasUnavailableSelection).toBe(false);
    expect(workspace.resultsPublished).toBe(false);
  });

  it("flags sections whose results have been published", async () => {
    const records = setupSelects([
      [scheduleRow({ examStatus: "completed" })],
      [sectionRow()],
      [],
      [{ id: MARK_ID }],
    ]);

    const workspace = await getMarksWorkspace(
      SCHOOL_ID,
      { id: USER_ID, role: "admin" },
      { scheduleId: SCHEDULE_ID, sectionId: SECTION_ID },
    );

    expect(workspace.resultsPublished).toBe(true);
    expect(records).toHaveLength(4);
    expect(records[3]?.fromTable).toBe("exam_results");
    expect(conditionParams(records[3]!)).toEqual(
      expect.arrayContaining([
        SCHOOL_ID,
        EXAM_ID,
        CLASS_ID,
        SECTION_ID,
        "published",
      ]),
    );
    expect(conditionParams(records[3]!)).not.toContain(OTHER_SCHOOL_ID);
  });
});
