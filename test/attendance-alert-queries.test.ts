import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import { getAttendanceAlertsForUser } from "@/lib/attendance/alert-queries";
import type { UserRole } from "@/lib/db/schema/auth";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const ALERT_ID = "44444444-4444-4444-8444-444444444444";
const STUDENT_ID = "55555555-5555-4555-8555-555555555555";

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
  limitCalls: number[];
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
      limitCalls: [],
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
      return chain;
    });
    chain.limit = vi.fn((limit: number) => {
      record.limitCalls.push(limit);
      return Promise.resolve(rows);
    });

    return chain;
  });

  return records;
}

const alertRow = {
  id: ALERT_ID,
  schoolId: SCHOOL_ID,
  studentId: STUDENT_ID,
  studentName: "Sara Khan",
  admissionNumber: "ADM-2026-0001",
  classId: "66666666-6666-4666-8666-666666666666",
  sectionId: "77777777-7777-4777-8777-777777777777",
  className: "Grade 1",
  sectionName: "A",
  recipientUserId: USER_ID,
  recipientName: "Class Teacher",
  rule: "consecutive",
  month: "2026-09",
  threshold: 2,
  absenceCount: 2,
  triggerDate: "2026-09-14",
  readAt: new Date("2026-09-14T10:00:00.000Z"),
  createdAt: new Date("2026-09-14T08:00:00.000Z"),
  updatedAt: new Date("2026-09-14T10:00:00.000Z"),
};

describe("attendance alert queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("short-circuits invalid identifiers and roles without querying", async () => {
    await expect(
      getAttendanceAlertsForUser("bad-school", {
        id: USER_ID,
        role: "class_teacher",
      }),
    ).resolves.toEqual([]);
    await expect(
      getAttendanceAlertsForUser(SCHOOL_ID, {
        id: "bad-user",
        role: "class_teacher",
      }),
    ).resolves.toEqual([]);

    for (const role of [
      "teacher",
      "accounts",
      "student",
      "parent",
    ] as const satisfies readonly UserRole[]) {
      await expect(
        getAttendanceAlertsForUser(SCHOOL_ID, { id: USER_ID, role }),
      ).resolves.toEqual([]);
    }

    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("returns school-scoped alerts for an assigned class teacher only", async () => {
    const records = setupSelects([[alertRow]]);

    const result = await getAttendanceAlertsForUser(SCHOOL_ID, {
      id: USER_ID,
      role: "class_teacher",
    });

    expect(result).toEqual([
      {
        ...alertRow,
        readAt: "2026-09-14T10:00:00.000Z",
        createdAt: "2026-09-14T08:00:00.000Z",
        updatedAt: "2026-09-14T10:00:00.000Z",
      },
    ]);
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("attendance_alerts");
    expect(records[0]?.joinTables).toEqual([
      "students",
      "alert_student_users",
      "alert_recipient_users",
      "classes",
      "sections",
    ]);
    expect(records[0]?.orderByCalls).toBe(1);
    expect(records[0]?.limitCalls).toEqual([100]);

    const params = conditionParams(records[0]!);
    expect(params).toEqual(
      expect.arrayContaining([SCHOOL_ID, USER_ID]),
    );
    expect(params).not.toContain(OTHER_SCHOOL_ID);
  });

  it.each(["admin", "super_admin"] as const)(
    "returns all alerts in the active school for %s",
    async (role) => {
      const records = setupSelects([[alertRow]]);

      const result = await getAttendanceAlertsForUser(SCHOOL_ID, {
        id: USER_ID,
        role,
      });

      expect(result).toHaveLength(1);
      const params = conditionParams(records[0]!);
      expect(params).toContain(SCHOOL_ID);
      expect(params).not.toContain(OTHER_SCHOOL_ID);
      expect(
        dialect.sqlToQuery(
          records[0]!.conditions[0] as Parameters<
            PgDialect["sqlToQuery"]
          >[0],
        ).sql,
      ).not.toMatch(/recipient_user_id/);
    },
  );

  it("supports unread-only filtering, limit clamping, and null read state", async () => {
    const unreadRecords = setupSelects([
      [{ ...alertRow, readAt: null }],
    ]);

    const result = await getAttendanceAlertsForUser(
      SCHOOL_ID,
      { id: USER_ID, role: "admin" },
      { unreadOnly: true, limit: 9999 },
    );

    expect(result[0]?.readAt).toBeNull();
    expect(unreadRecords[0]?.limitCalls).toEqual([200]);
    const conditionSql = unreadRecords[0]!.conditions
      .map(
        (condition) =>
          dialect.sqlToQuery(
            condition as Parameters<PgDialect["sqlToQuery"]>[0],
          ).sql,
      )
      .join(" ");
    expect(conditionSql).toMatch(/read_at.*is null/i);

    const defaultRecords = setupSelects([[]]);
    await getAttendanceAlertsForUser(
      SCHOOL_ID,
      { id: USER_ID, role: "admin" },
      { limit: 0 },
    );
    expect(defaultRecords[0]?.limitCalls).toEqual([1]);

    const fallbackRecords = setupSelects([[]]);
    await getAttendanceAlertsForUser(SCHOOL_ID, {
      id: USER_ID,
      role: "admin",
    });
    expect(fallbackRecords[0]?.limitCalls).toEqual([100]);
  });
});
