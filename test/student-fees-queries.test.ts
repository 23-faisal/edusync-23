import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import { getStudentFeeWorkspace } from "@/lib/fees/queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const SESSION_ID = "44444444-4444-4444-8444-444444444444";
const CLASS_ID = "55555555-5555-4555-8555-555555555555";
const STRUCTURE_ID = "66666666-6666-4666-8666-666666666666";
const STUDENT_ONE_ID = "77777777-7777-4777-8777-777777777777";
const STUDENT_TWO_ID = "88888888-8888-4888-8888-888888888888";
const FEE_ONE_ID = "99999999-9999-4999-8999-999999999999";
const FEE_TWO_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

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
    const addJoin = vi.fn(
      (table: Parameters<typeof getTableName>[0], condition?: unknown) => {
        record.joinTables.push(getTableName(table));
        if (condition) {
          record.joinConditions.push(condition);
        }
        return chain;
      },
    );
    chain.innerJoin = addJoin;
    chain.leftJoin = addJoin;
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
    chain.then = resolved.then.bind(resolved);

    return chain;
  });

  return records;
}

function feeRow(overrides: Record<string, unknown> = {}) {
  return {
    id: FEE_ONE_ID,
    studentId: STUDENT_ONE_ID,
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    classId: CLASS_ID,
    className: "Grade 1",
    sectionName: "A",
    feeStructureId: STRUCTURE_ID,
    structureName: "Grade 1 Monthly Tuition",
    categoryName: "Monthly Fee",
    frequency: "monthly",
    academicSessionName: "2026-2027",
    amountDue: 1200,
    discount: 200,
    dueDate: "2026-10-10",
    status: "partial",
    invoiceNumber: "INV-2026-0001",
    ...overrides,
  };
}

function studentRow(overrides: Record<string, unknown> = {}) {
  return {
    id: STUDENT_ONE_ID,
    name: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    classId: CLASS_ID,
    className: "Grade 1",
    sectionName: "A",
    ...overrides,
  };
}

function structureOptionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: STRUCTURE_ID,
    name: "Grade 1 Monthly Tuition",
    categoryName: "Monthly Fee",
    academicSessionId: SESSION_ID,
    academicSessionName: "2026-2027",
    classId: CLASS_ID,
    className: "Grade 1",
    amount: 1200,
    frequency: "monthly",
    dueDate: "2026-10-10",
    ...overrides,
  };
}

function baseOptions() {
  return [
    [{ id: SESSION_ID, name: "2026-2027", isActive: true }],
    [
      {
        id: CLASS_ID,
        name: "Grade 1",
        academicSessionId: SESSION_ID,
        academicSessionName: "2026-2027",
      },
    ],
  ];
}

describe("student fee workspace queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid school identifiers without querying the database", async () => {
    await expect(getStudentFeeWorkspace("not-a-school")).resolves.toEqual({
      fees: [],
      students: [],
      structures: [],
      sessions: [],
      classes: [],
    });
    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("returns school-scoped fees, balances, active students, active structures, sessions, and classes", async () => {
    const records = setupSelects([
      [
        feeRow(),
        feeRow({
          id: FEE_TWO_ID,
          studentId: STUDENT_TWO_ID,
          studentName: "Ali Khan",
          admissionNumber: "ADM-2026-0002",
          feeStructureId: "structure-2",
          structureName: "Cultural Activity",
          categoryName: "Cultural Fee",
          frequency: "one_time",
          amountDue: 500,
          discount: 0,
          dueDate: null,
          status: "pending",
          invoiceNumber: null,
        }),
      ],
      [
        { studentFeeId: FEE_ONE_ID, amount: 300, transactionType: "payment" },
        { studentFeeId: FEE_ONE_ID, amount: 200, transactionType: "payment" },
        { studentFeeId: FEE_ONE_ID, amount: 100, transactionType: "refund" },
        { studentFeeId: FEE_TWO_ID, amount: 500, transactionType: "payment" },
        { studentFeeId: "other-school-fee", amount: 999, transactionType: "payment" },
      ],
      [
        studentRow(),
        studentRow({
          id: STUDENT_TWO_ID,
          name: "Ali Khan",
          admissionNumber: "ADM-2026-0002",
          sectionName: "B",
        }),
      ],
      [
        structureOptionRow(),
        structureOptionRow({
          id: "structure-2",
          name: "Cultural Activity",
          categoryName: "Cultural Fee",
          classId: null,
          className: null,
          amount: 500,
          frequency: "one_time",
          dueDate: null,
        }),
      ],
      ...baseOptions(),
    ]);

    const workspace = await getStudentFeeWorkspace(SCHOOL_ID);

    expect(records).toHaveLength(6);
    expect(workspace.fees).toEqual([
      expect.objectContaining({
        id: FEE_ONE_ID,
        netDue: 1000,
        paidAmount: 400,
        balance: 600,
      }),
      expect.objectContaining({
        id: FEE_TWO_ID,
        netDue: 500,
        paidAmount: 500,
        balance: 0,
      }),
    ]);
    expect(workspace.students).toEqual([
      {
        id: STUDENT_ONE_ID,
        name: "Sara Khan",
        admissionNumber: "ADM-2026-0001",
        classId: CLASS_ID,
        className: "Grade 1",
        sectionName: "A",
      },
      {
        id: STUDENT_TWO_ID,
        name: "Ali Khan",
        admissionNumber: "ADM-2026-0002",
        classId: CLASS_ID,
        className: "Grade 1",
        sectionName: "B",
      },
    ]);
    expect(workspace.structures).toHaveLength(2);
    expect(workspace.structures[1]).toMatchObject({
      id: "structure-2",
      categoryName: "Cultural Fee",
      classId: null,
      className: null,
      frequency: "one_time",
      dueDate: null,
    });
    expect(workspace.sessions).toEqual([
      { id: SESSION_ID, name: "2026-2027", isActive: true },
    ]);
    expect(workspace.classes).toEqual([
      {
        id: CLASS_ID,
        name: "Grade 1",
        academicSessionId: SESSION_ID,
        academicSessionName: "2026-2027",
      },
    ]);

    expect(records[0]?.fromTable).toBe("student_fees");
    expect(records[0]?.joinTables).toEqual([
      "students",
      "users",
      "fee_structures",
      "fee_categories",
      "academic_sessions",
      "classes",
      "sections",
      "invoices",
    ]);
    expect(records[0]?.orderByCalls).toBe(1);
    expect(conditionParams(records[0]!)).toContain(SCHOOL_ID);
    expect(conditionParams(records[0]!)).not.toContain(OTHER_SCHOOL_ID);

    expect(records[1]?.fromTable).toBe("fee_payments");
    expect(conditionParams(records[1]!)).toContain(SCHOOL_ID);
    expect(conditionParams(records[1]!)).not.toContain(OTHER_SCHOOL_ID);

    expect(records[2]?.fromTable).toBe("students");
    expect(records[2]?.joinTables).toEqual([
      "users",
      "classes",
      "sections",
    ]);
    expect(records[2]?.orderByCalls).toBe(1);
    expect(conditionParams(records[2]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, "active"]),
    );
    expect(conditionParams(records[2]!)).not.toContain(OTHER_SCHOOL_ID);

    expect(records[3]?.fromTable).toBe("fee_structures");
    expect(records[3]?.joinTables).toEqual([
      "fee_categories",
      "academic_sessions",
      "classes",
    ]);
    expect(records[3]?.orderByCalls).toBe(1);
    expect(conditionParams(records[3]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, true]),
    );
    expect(conditionParams(records[3]!)).not.toContain(OTHER_SCHOOL_ID);

    expect(records[4]?.fromTable).toBe("academic_sessions");
    expect(conditionParams(records[4]!)).toContain(SCHOOL_ID);

    expect(records[5]?.fromTable).toBe("classes");
    expect(records[5]?.joinTables).toEqual(["academic_sessions"]);
    expect(conditionParams(records[5]!)).toContain(SCHOOL_ID);
    expect(conditionParams(records[5]!)).not.toContain(OTHER_SCHOOL_ID);
  });

  it("returns zero paid and full balance when a fee has no payments", async () => {
    setupSelects([
      [feeRow()],
      [],
      [studentRow()],
      [structureOptionRow()],
      ...baseOptions(),
    ]);

    const workspace = await getStudentFeeWorkspace(SCHOOL_ID);

    expect(workspace.fees[0]).toMatchObject({
      netDue: 1000,
      paidAmount: 0,
      balance: 1000,
    });
  });
});
