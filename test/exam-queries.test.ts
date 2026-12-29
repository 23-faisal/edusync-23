import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import { getExamsWithSchedules } from "@/lib/exams/queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const TEACHER_ID = "44444444-4444-4444-8444-444444444444";
const SESSION_ID = "55555555-5555-4555-8555-555555555555";
const CLASS_ID = "66666666-6666-4666-8666-666666666666";
const OTHER_CLASS_ID = "77777777-7777-4777-8777-777777777777";
const SUBJECT_ID = "88888888-8888-4888-8888-888888888888";
const EXAM_ID = "99999999-9999-4999-8999-999999999999";
const OTHER_EXAM_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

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
  limitCalls: number;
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

function scheduleRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "schedule-1",
    examId: EXAM_ID,
    examName: "Midterm Examination",
    examStatus: "scheduled",
    classId: CLASS_ID,
    className: "Grade 6",
    subjectId: SUBJECT_ID,
    subjectName: "Mathematics",
    subjectCode: "MATH",
    examDate: "2026-10-06",
    startTime: "09:00:00",
    durationMinutes: 90,
    room: "Hall A",
    maxMarks: 100,
    passingMarks: 33,
    ...overrides,
  };
}

function examRow(overrides: Record<string, unknown> = {}) {
  return {
    id: EXAM_ID,
    academicSessionId: SESSION_ID,
    academicSessionName: "2026-2027",
    name: "Midterm Examination",
    description: "Term assessment",
    startDate: "2026-10-05",
    endDate: "2026-10-15",
    status: "scheduled",
    ...overrides,
  };
}

describe("exam queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid school and scoped identifiers without querying the database", async () => {
    await expect(
      getExamsWithSchedules("not-a-school", {
        id: USER_ID,
        role: "admin",
      }),
    ).resolves.toEqual({ exams: [], schedules: [] });

    await expect(
      getExamsWithSchedules(SCHOOL_ID, {
        id: "not-a-uuid",
        role: "teacher",
      }),
    ).resolves.toEqual({ exams: [], schedules: [] });

    await expect(
      getExamsWithSchedules(SCHOOL_ID, {
        id: "not-a-uuid",
        role: "class_teacher",
      }),
    ).resolves.toEqual({ exams: [], schedules: [] });

    expect(dbSelect).not.toHaveBeenCalled();
  });

  it.each(["admin", "super_admin", "accounts"] as const)(
    "returns every active-school exam and schedule with schedule counts for %s",
    async (role) => {
      const records = setupSelects([
        [
          scheduleRow(),
          scheduleRow({ id: "schedule-2", subjectId: "subject-2" }),
          scheduleRow({
            id: "schedule-3",
            examId: OTHER_EXAM_ID,
            examName: "Final Examination",
          }),
        ],
        [
          examRow(),
          examRow({
            id: OTHER_EXAM_ID,
            name: "Final Examination",
            status: "draft",
          }),
        ],
      ]);

      const result = await getExamsWithSchedules(SCHOOL_ID, {
        id: USER_ID,
        role,
      });

      expect(result.schedules).toHaveLength(3);
      expect(result.exams).toHaveLength(2);
      expect(result.exams.map((exam) => exam.scheduleCount)).toEqual([2, 1]);
      expect(records).toHaveLength(2);

      expect(records[0]?.fromTable).toBe("exam_schedules");
      expect(records[0]?.joinTables).toEqual([
        "exams",
        "classes",
        "subjects",
      ]);
      expect(records[0]?.orderByCalls).toBe(1);
      expect(conditionParams(records[0]!)).toContain(SCHOOL_ID);
      expect(conditionParams(records[0]!)).not.toContain(OTHER_SCHOOL_ID);
      for (const condition of records[0]?.joinConditions ?? []) {
        expect(paramsOf(condition)).toContain(SCHOOL_ID);
      }

      expect(records[1]?.fromTable).toBe("exams");
      expect(records[1]?.joinTables).toEqual(["academic_sessions"]);
      expect(records[1]?.orderByCalls).toBe(1);
      expect(conditionParams(records[1]!)).toContain(SCHOOL_ID);
      expect(conditionParams(records[1]!)).not.toContain(OTHER_SCHOOL_ID);
      expect(paramsOf(records[1]?.joinConditions[0])).toContain(SCHOOL_ID);
    },
  );

  it("lets guest preview admins read the designated school despite a non-UUID guest id", async () => {
    const records = setupSelects([
      [scheduleRow()],
      [examRow()],
    ]);

    const result = await getExamsWithSchedules(SCHOOL_ID, {
      id: "guest-user",
      role: "admin",
      isGuest: true,
    });

    expect(result.exams).toHaveLength(1);
    expect(result.exams[0]?.scheduleCount).toBe(1);
    expect(result.schedules).toHaveLength(1);
    expect(records).toHaveLength(2);
  });

  it.each(["teacher", "class_teacher"] as const)(
    "restricts %s to classes from their class and subject assignments",
    async (role) => {
      const records = setupSelects([
        [{ id: TEACHER_ID }],
        [{ classId: CLASS_ID }],
        [{ classId: CLASS_ID }, { classId: OTHER_CLASS_ID }],
        [scheduleRow(), scheduleRow({ id: "schedule-2", classId: OTHER_CLASS_ID })],
        [examRow()],
      ]);

      const result = await getExamsWithSchedules(SCHOOL_ID, {
        id: USER_ID,
        role,
      });

      expect(result.schedules).toHaveLength(2);
      expect(result.exams).toHaveLength(1);
      expect(result.exams[0]?.scheduleCount).toBe(2);
      expect(records).toHaveLength(5);

      expect(records[0]?.fromTable).toBe("teachers");
      expect(records[0]?.limitCalls).toBe(1);
      expect(conditionParams(records[0]!)).toEqual(
        expect.arrayContaining([SCHOOL_ID, USER_ID]),
      );
      expect(conditionParams(records[0]!)).not.toContain(OTHER_SCHOOL_ID);

      expect(records[1]?.fromTable).toBe("class_assignments");
      expect(conditionParams(records[1]!)).toEqual(
        expect.arrayContaining([SCHOOL_ID, TEACHER_ID]),
      );

      expect(records[2]?.fromTable).toBe("teacher_assignments");
      expect(conditionParams(records[2]!)).toEqual(
        expect.arrayContaining([SCHOOL_ID, TEACHER_ID]),
      );

      expect(records[3]?.fromTable).toBe("exam_schedules");
      const scheduleParams = conditionParams(records[3]!);
      expect(scheduleParams).toEqual(
        expect.arrayContaining([SCHOOL_ID, CLASS_ID, OTHER_CLASS_ID]),
      );
      expect(scheduleParams).not.toContain(OTHER_SCHOOL_ID);
    },
  );

  it("returns no exams for teachers without a teacher profile", async () => {
    const records = setupSelects([[]]);

    await expect(
      getExamsWithSchedules(SCHOOL_ID, {
        id: USER_ID,
        role: "teacher",
      }),
    ).resolves.toEqual({ exams: [], schedules: [] });

    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("teachers");
  });

  it("returns no exams for teachers with no assigned classes", async () => {
    const records = setupSelects([[{ id: TEACHER_ID }], [], []]);

    await expect(
      getExamsWithSchedules(SCHOOL_ID, {
        id: USER_ID,
        role: "class_teacher",
      }),
    ).resolves.toEqual({ exams: [], schedules: [] });

    expect(records).toHaveLength(3);
  });

  it("restricts students to schedules for their own class", async () => {
    const records = setupSelects([
      [{ classId: CLASS_ID }],
      [scheduleRow()],
      [examRow()],
    ]);

    const result = await getExamsWithSchedules(SCHOOL_ID, {
      id: USER_ID,
      role: "student",
    });

    expect(result.exams).toHaveLength(1);
    expect(result.schedules).toHaveLength(1);
    expect(records).toHaveLength(3);
    expect(records[0]?.fromTable).toBe("students");
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, USER_ID]),
    );
    expect(conditionParams(records[1]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, CLASS_ID]),
    );
    expect(conditionParams(records[1]!)).not.toContain(OTHER_CLASS_ID);
  });

  it("restricts parents to schedules for linked children's classes", async () => {
    const records = setupSelects([
      [{ classId: CLASS_ID }, { classId: OTHER_CLASS_ID }],
      [scheduleRow()],
      [examRow()],
    ]);

    const result = await getExamsWithSchedules(SCHOOL_ID, {
      id: USER_ID,
      role: "parent",
    });

    expect(result.exams).toHaveLength(1);
    expect(records).toHaveLength(3);
    expect(records[0]?.fromTable).toBe("parents");
    expect(records[0]?.joinTables).toEqual(["student_parents", "students"]);
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, USER_ID]),
    );
    for (const condition of records[0]?.joinConditions ?? []) {
      expect(paramsOf(condition)).toContain(SCHOOL_ID);
    }
    expect(conditionParams(records[1]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, CLASS_ID, OTHER_CLASS_ID]),
    );
  });

  it("returns an empty result for students with no assigned class", async () => {
    const records = setupSelects([[{ classId: null }]]);

    await expect(
      getExamsWithSchedules(SCHOOL_ID, {
        id: USER_ID,
        role: "student",
      }),
    ).resolves.toEqual({ exams: [], schedules: [] });

    expect(records).toHaveLength(1);
  });
});
