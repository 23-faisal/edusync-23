import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import {
  getAttendanceRoster,
  getAttendanceSectionOptions,
} from "@/lib/attendance/queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const CLASS_ID = "44444444-4444-4444-8444-444444444444";
const SECTION_ID = "55555555-5555-4555-8555-555555555555";
const DATE = "2026-09-14";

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
    chain.orderBy = vi.fn(() => {
      record.orderByCalls += 1;
      return Promise.resolve(rows);
    });

    return chain;
  });

  return records;
}

describe("attendance queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid identifiers without querying the database", async () => {
    await expect(
      getAttendanceSectionOptions("not-a-uuid", {
        id: USER_ID,
        role: "admin",
      }),
    ).resolves.toEqual([]);

    for (const role of [
      "accounts",
      "teacher",
      "student",
      "parent",
    ] as const) {
      await expect(
        getAttendanceSectionOptions(SCHOOL_ID, {
          id: USER_ID,
          role,
        }),
      ).resolves.toEqual([]);
    }

    await expect(
      getAttendanceSectionOptions(SCHOOL_ID, {
        id: "not-a-uuid",
        role: "class_teacher",
      }),
    ).resolves.toEqual([]);

    await expect(
      getAttendanceRoster(SCHOOL_ID, "bad-class", SECTION_ID, DATE),
    ).resolves.toEqual([]);
    await expect(
      getAttendanceRoster(SCHOOL_ID, CLASS_ID, "bad-section", DATE),
    ).resolves.toEqual([]);
    await expect(
      getAttendanceRoster(SCHOOL_ID, CLASS_ID, SECTION_ID, "2026-02-30"),
    ).resolves.toEqual([]);
    await expect(
      getAttendanceRoster("not-a-school", CLASS_ID, SECTION_ID, DATE),
    ).resolves.toEqual([]);

    expect(dbSelect).not.toHaveBeenCalled();
  });

  it.each(["admin", "super_admin"] as const)(
    "returns every active-school section for %s",
    async (role) => {
      const records = setupSelects([
        [
          {
            id: SECTION_ID,
            classId: CLASS_ID,
            name: "A",
            className: "Grade 1",
            academicSessionName: "2026-2027",
          },
        ],
      ]);

      const result = await getAttendanceSectionOptions(SCHOOL_ID, {
        id: USER_ID,
        role,
      });

      expect(result).toEqual([
        {
          id: SECTION_ID,
          classId: CLASS_ID,
          name: "A",
          className: "Grade 1",
          academicSessionName: "2026-2027",
        },
      ]);
      expect(records).toHaveLength(1);
      expect(records[0]?.fromTable).toBe("sections");
      expect(records[0]?.joinTables).toEqual([
        "classes",
        "academic_sessions",
      ]);
      expect(records[0]?.orderByCalls).toBe(1);
      expect(conditionParams(records[0]!)).toContain(SCHOOL_ID);
      expect(conditionParams(records[0]!)).not.toContain(OTHER_SCHOOL_ID);
    },
  );

  it("restricts class teachers to sections where they are assigned", async () => {
    const records = setupSelects([
      [
        {
          id: SECTION_ID,
          classId: CLASS_ID,
          name: "A",
          className: "Grade 1",
          academicSessionName: "2026-2027",
        },
      ],
    ]);

    const result = await getAttendanceSectionOptions(SCHOOL_ID, {
      id: USER_ID,
      role: "class_teacher",
    });

    expect(result).toHaveLength(1);
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("sections");
    expect(records[0]?.joinTables).toEqual([
      "classes",
      "academic_sessions",
      "class_assignments",
      "teachers",
    ]);
    const params = conditionParams(records[0]!);
    expect(params).toEqual(expect.arrayContaining([SCHOOL_ID, USER_ID]));
    expect(params).not.toContain(OTHER_SCHOOL_ID);
  });

  it("loads the school-scoped class roster with date-specific attendance", async () => {
    const records = setupSelects([
      [
        {
          id: "student-1",
          userId: "student-user-1",
          name: "Sara Khan",
          admissionNumber: "ADM-2026-0001",
          status: "active",
          attendanceId: "attendance-1",
          attendanceStatus: "present",
          attendanceRemarks: "On time",
          attendanceRecordedById: USER_ID,
          attendanceUpdatedAt: new Date("2026-09-14T08:00:00.000Z"),
        },
        {
          id: "student-2",
          userId: "student-user-2",
          name: "Omar Khan",
          admissionNumber: "ADM-2026-0002",
          status: "active",
          attendanceId: null,
          attendanceStatus: null,
          attendanceRemarks: null,
          attendanceRecordedById: null,
          attendanceUpdatedAt: null,
        },
      ],
    ]);

    const result = await getAttendanceRoster(
      SCHOOL_ID,
      CLASS_ID,
      SECTION_ID,
      DATE,
    );

    expect(result).toEqual([
      {
        id: "student-1",
        userId: "student-user-1",
        name: "Sara Khan",
        admissionNumber: "ADM-2026-0001",
        status: "active",
        attendance: {
          id: "attendance-1",
          status: "present",
          remarks: "On time",
          recordedById: USER_ID,
          updatedAt: "2026-09-14T08:00:00.000Z",
        },
      },
      {
        id: "student-2",
        userId: "student-user-2",
        name: "Omar Khan",
        admissionNumber: "ADM-2026-0002",
        status: "active",
        attendance: null,
      },
    ]);

    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("students");
    expect(records[0]?.joinTables).toEqual(["users", "student_attendance"]);
    const params = conditionParams(records[0]!);
    expect(params).toEqual(
      expect.arrayContaining([
        SCHOOL_ID,
        CLASS_ID,
        SECTION_ID,
        DATE,
        "active",
      ]),
    );
    expect(params).not.toContain(OTHER_SCHOOL_ID);

    const attendanceJoinCondition = paramsOf(
      records[0]?.joinConditions.find((condition) => {
        const joined = paramsOf(condition);
        return joined.includes(SCHOOL_ID) && joined.includes(DATE);
      }),
    );
    expect(attendanceJoinCondition).toEqual(
      expect.arrayContaining([SCHOOL_ID, DATE]),
    );
  });

  it("returns an empty roster when the selected section has no active students", async () => {
    const records = setupSelects([[]]);

    await expect(
      getAttendanceRoster(SCHOOL_ID, CLASS_ID, SECTION_ID, DATE),
    ).resolves.toEqual([]);
    expect(records).toHaveLength(1);
    expect(conditionParams(records[0]!)).toContain(SCHOOL_ID);
  });
});
