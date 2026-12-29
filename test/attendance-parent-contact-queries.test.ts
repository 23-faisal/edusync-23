import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import {
  getParentContactStudentDetail,
  getParentContactStudents,
} from "@/lib/attendance/parent-contact-queries";
import type { UserRole } from "@/lib/db/schema/auth";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const STUDENT_ID = "44444444-4444-4444-8444-444444444444";
const PARENT_ID = "55555555-5555-4555-8555-555555555555";
const ALERT_ID = "66666666-6666-4666-8666-666666666666";
const CONTACT_ID = "77777777-7777-4777-8777-777777777777";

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

const studentRow = {
  id: STUDENT_ID,
  name: "Sara Khan",
  admissionNumber: "ADM-2026-0001",
  classId: "88888888-8888-4888-8888-888888888888",
  sectionId: "99999999-9999-4999-8999-999999999999",
  className: "Grade 1",
  sectionName: "A",
  parentId: PARENT_ID,
  parentName: "Ayesha Khan",
  parentPhone: "+92 300 1234567",
  relationship: "mother",
};

const historyRow = {
  id: CONTACT_ID,
  studentId: STUDENT_ID,
  parentId: PARENT_ID,
  alertId: ALERT_ID,
  method: "call",
  contactedAt: new Date("2026-09-14T10:00:00.000Z"),
  note: "Parent answered and confirmed the absence.",
  recordedById: USER_ID,
  createdAt: new Date("2026-09-14T10:01:00.000Z"),
  parentName: "Ayesha Khan",
  parentPhone: "+92 300 1234567",
  recordedByName: "Class Teacher",
};

function actor(role: UserRole, id = USER_ID) {
  return { id, role };
}

describe("parent contact queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("short-circuits invalid identifiers and roles without querying", async () => {
    await expect(
      getParentContactStudents("bad-school", actor("admin")),
    ).resolves.toEqual([]);
    await expect(
      getParentContactStudents(SCHOOL_ID, actor("class_teacher", "bad-user")),
    ).resolves.toEqual([]);
    await expect(
      getParentContactStudentDetail("bad-school", actor("admin"), STUDENT_ID),
    ).resolves.toBeNull();
    await expect(
      getParentContactStudentDetail(SCHOOL_ID, actor("admin"), "bad-student"),
    ).resolves.toBeNull();

    for (const role of [
      "teacher",
      "accounts",
      "student",
      "parent",
    ] as const satisfies readonly UserRole[]) {
      await expect(
        getParentContactStudents(SCHOOL_ID, actor(role)),
      ).resolves.toEqual([]);
      await expect(
        getParentContactStudentDetail(SCHOOL_ID, actor(role), STUDENT_ID),
      ).resolves.toBeNull();
    }

    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("lists active students and parent contact details for admins school-wide", async () => {
    const records = setupSelects([[studentRow]]);

    const result = await getParentContactStudents(SCHOOL_ID, actor("admin"));

    expect(result).toEqual([studentRow]);
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("students");
    expect(records[0]?.joinTables).toEqual([
      "parent_contact_student_users",
      "classes",
      "sections",
      "student_parents",
      "parents",
      "parent_contact_parent_users",
      "class_assignments",
      "teachers",
    ]);
    expect(records[0]?.orderByCalls).toBe(1);
    expect(records[0]?.limitCalls).toEqual([200]);

    const params = conditionParams(records[0]!);
    expect(params).toEqual(expect.arrayContaining([SCHOOL_ID, "active"]));
    expect(params).not.toContain(OTHER_SCHOOL_ID);
    expect(params).not.toContain(USER_ID);
  });

  it("restricts class teachers to students in their assigned classes and sections", async () => {
    const records = setupSelects([[studentRow]]);

    const result = await getParentContactStudents(
      SCHOOL_ID,
      actor("class_teacher"),
    );

    expect(result).toHaveLength(1);
    const params = conditionParams(records[0]!);
    expect(params).toEqual(
      expect.arrayContaining([SCHOOL_ID, "active", USER_ID]),
    );
    expect(params).not.toContain(OTHER_SCHOOL_ID);
  });

  it.each(["admin", "super_admin"] as const)(
    "loads a student's contact details and communication history for %s",
    async (role) => {
      const records = setupSelects([[studentRow], [historyRow]]);

      const result = await getParentContactStudentDetail(
        SCHOOL_ID,
        actor(role),
        STUDENT_ID,
      );

      expect(result).toEqual({
        ...studentRow,
        history: [
          {
            ...historyRow,
            contactedAt: "2026-09-14T10:00:00.000Z",
            createdAt: "2026-09-14T10:01:00.000Z",
          },
        ],
      });
      expect(records).toHaveLength(2);
      const studentParams = conditionParams(records[0]!);
      expect(studentParams).toEqual(
        expect.arrayContaining([SCHOOL_ID, STUDENT_ID, "active"]),
      );
      expect(studentParams).not.toContain(OTHER_SCHOOL_ID);
      expect(records[0]?.limitCalls).toEqual([1]);

      expect(records[1]?.fromTable).toBe("attendance_parent_contacts");
      expect(records[1]?.joinTables).toEqual([
        "parents",
        "parent_contact_history_parent_users",
        "parent_contact_history_recorded_by_users",
      ]);
      expect(records[1]?.orderByCalls).toBe(1);
      expect(records[1]?.limitCalls).toEqual([100]);
      const historyParams = conditionParams(records[1]!);
      expect(historyParams).toEqual(
        expect.arrayContaining([SCHOOL_ID, STUDENT_ID]),
      );
      expect(historyParams).not.toContain(OTHER_SCHOOL_ID);
    },
  );

  it("scopes class-teacher detail and history to their own assigned classes", async () => {
    const scoped = setupSelects([[studentRow], []]);

    const result = await getParentContactStudentDetail(
      SCHOOL_ID,
      actor("class_teacher"),
      STUDENT_ID,
    );

    expect(result?.history).toEqual([]);
    const studentParams = conditionParams(scoped[0]!);
    expect(studentParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID, "active", USER_ID]),
    );
    expect(studentParams).not.toContain(OTHER_SCHOOL_ID);

    setupSelects([[]]);
    await expect(
      getParentContactStudentDetail(
        SCHOOL_ID,
        actor("class_teacher"),
        "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      ),
    ).resolves.toBeNull();
  });

  it("returns null without history queries when the student is outside scope", async () => {
    const records = setupSelects([[]]);

    const result = await getParentContactStudentDetail(
      SCHOOL_ID,
      actor("admin"),
      STUDENT_ID,
    );

    expect(result).toBeNull();
    expect(records).toHaveLength(1);
  });
});
