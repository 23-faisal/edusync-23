import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import {
  getActiveStaffOptions,
  getOwnStaffAttendanceForDate,
  getStaffAttendanceHistory,
} from "@/lib/attendance/staff-queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const STAFF_ID = "44444444-4444-4444-8444-444444444444";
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
    chain.then = (
      resolve: (value: unknown) => void,
      reject: (reason: unknown) => void,
    ) => Promise.resolve(rows).then(resolve, reject);

    return chain;
  });

  return records;
}

describe("staff attendance queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid identifiers without querying the database", async () => {
    await expect(getActiveStaffOptions("bad-school")).resolves.toEqual([]);
    await expect(
      getStaffAttendanceHistory(SCHOOL_ID, { staffUserId: "bad-user" }),
    ).resolves.toEqual([]);
    await expect(
      getOwnStaffAttendanceForDate(SCHOOL_ID, USER_ID, "2026-02-30"),
    ).resolves.toBeNull();
    await expect(
      getOwnStaffAttendanceForDate("bad-school", USER_ID, DATE),
    ).resolves.toBeNull();
    await expect(
      getOwnStaffAttendanceForDate(SCHOOL_ID, "bad-user", DATE),
    ).resolves.toBeNull();
    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("loads active school staff accounts in every staff role", async () => {
    const records = setupSelects([
      [
        {
          id: STAFF_ID,
          name: "Omar Teacher",
          username: "omar",
          email: "omar@example.com",
          role: "teacher",
        },
      ],
    ]);

    await expect(getActiveStaffOptions(SCHOOL_ID)).resolves.toEqual([
      {
        id: STAFF_ID,
        name: "Omar Teacher",
        username: "omar",
        email: "omar@example.com",
        role: "teacher",
      },
    ]);
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("users");
    expect(records[0]?.orderByCalls).toBe(1);
    const params = conditionParams(records[0]!);
    expect(params).toEqual(
      expect.arrayContaining([
        SCHOOL_ID,
        true,
        "admin",
        "accounts",
        "class_teacher",
        "teacher",
      ]),
    );
    expect(params).not.toContain(OTHER_SCHOOL_ID);
  });

  it("loads school-scoped staff attendance history with filters and joins", async () => {
    const records = setupSelects([
      [
        {
          id: "attendance-1",
          staffUserId: STAFF_ID,
          staffName: "Omar Teacher",
          staffUsername: "omar",
          staffRole: "teacher",
          date: DATE,
          status: "present",
          remarks: "On time",
          recordedById: USER_ID,
          recordedByName: "Admin User",
          createdAt: new Date("2026-09-14T08:00:00.000Z"),
          updatedAt: new Date("2026-09-14T08:00:00.000Z"),
        },
      ],
    ]);

    const result = await getStaffAttendanceHistory(SCHOOL_ID, {
      staffUserId: STAFF_ID,
      fromDate: "2026-09-01",
      toDate: "2026-09-30",
      status: "present",
      limit: 20,
    });

    expect(result).toEqual([
      {
        id: "attendance-1",
        staffUserId: STAFF_ID,
        staffName: "Omar Teacher",
        staffUsername: "omar",
        staffRole: "teacher",
        date: DATE,
        status: "present",
        remarks: "On time",
        recordedById: USER_ID,
        recordedByName: "Admin User",
        createdAt: "2026-09-14T08:00:00.000Z",
        updatedAt: "2026-09-14T08:00:00.000Z",
      },
    ]);
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("staff_attendance");
    expect(records[0]?.joinTables).toEqual(["users", "recorded_by_users"]);
    expect(records[0]?.orderByCalls).toBe(1);
    expect(records[0]?.limitCalls).toEqual([20]);
    const params = conditionParams(records[0]!);
    expect(params).toEqual(
      expect.arrayContaining([
        SCHOOL_ID,
        STAFF_ID,
        "2026-09-01",
        "2026-09-30",
        "present",
      ]),
    );
    expect(params).not.toContain(OTHER_SCHOOL_ID);
  });

  it("clamps history limit and returns a staff member's own date record", async () => {
    const historyRecords = setupSelects([[]]);

    await getStaffAttendanceHistory(SCHOOL_ID, {
      limit: 5000,
      fromDate: "not-a-date",
      toDate: "not-a-date",
    });

    expect(historyRecords[0]?.limitCalls).toEqual([500]);
    const historyParams = conditionParams(historyRecords[0]!);
    expect(historyParams).not.toContain("not-a-date");

    const ownRecords = setupSelects([
      [{ id: "attendance-1", status: "late", remarks: "Traffic" }],
    ]);
    await expect(
      getOwnStaffAttendanceForDate(SCHOOL_ID, STAFF_ID, DATE),
    ).resolves.toEqual({
      id: "attendance-1",
      status: "late",
      remarks: "Traffic",
    });
    expect(ownRecords).toHaveLength(1);
    expect(ownRecords[0]?.limitCalls).toEqual([1]);
    expect(conditionParams(ownRecords[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, STAFF_ID, DATE]),
    );
  });
});
