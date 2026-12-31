import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());
const getStudentFeeWorkspace = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));
vi.mock("@/lib/fees/queries", () => ({
  getStudentFeeWorkspace,
}));

import { getPaymentWorkspace } from "@/lib/payments/queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const FEE_ID = "33333333-3333-4333-8333-333333333333";
const STUDENT_ID = "44444444-4444-4444-8444-444444444444";
const PAYMENT_ID = "55555555-5555-4555-8555-555555555555";
const REFUND_ID = "66666666-6666-4666-8666-666666666666";
const SECOND_PAYMENT_ID = "77777777-7777-4777-8777-777777777777";
const VOID_ID = "88888888-8888-4888-8888-888888888888";
const ACTOR_ID = "99999999-9999-4999-8999-999999999999";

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

function setupSelect(rows: unknown[]) {
  const record: QueryRecord = {
    fromTable: null,
    joinTables: [],
    joinConditions: [],
    conditions: [],
    orderByCalls: 0,
  };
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

  dbSelect.mockImplementationOnce(() => chain);

  return record;
}

function transactionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PAYMENT_ID,
    receiptNumber: "RCPT-2026-AAAA",
    transactionType: "payment",
    amount: 500,
    method: "cash",
    paidAt: new Date("2026-12-01T10:00:00.000Z"),
    reference: "REF-1",
    notes: null,
    studentFeeId: FEE_ID,
    relatedPaymentId: null,
    recordedById: ACTOR_ID,
    receiptSnapshot: {
      recordedBy: { id: ACTOR_ID, name: "Amina Accounts", role: "accounts" },
    },
    studentId: STUDENT_ID,
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    className: "Grade 1",
    sectionName: "A",
    categoryName: "Monthly Fee",
    structureName: "Grade 1 Monthly Tuition",
    academicSessionName: "2026-2027",
    invoiceNumber: "INV-2026-0001",
    ...overrides,
  };
}

const feeWorkspace = {
  fees: [
    {
      id: FEE_ID,
      studentId: STUDENT_ID,
      studentName: "Sara Khan",
      admissionNumber: "ADM-2026-0001",
      classId: null,
      className: "Grade 1",
      sectionName: "A",
      feeStructureId: "structure-1",
      structureName: "Grade 1 Monthly Tuition",
      categoryName: "Monthly Fee",
      frequency: "monthly",
      academicSessionName: "2026-2027",
      amountDue: 1200,
      discount: 200,
      netDue: 1000,
      paidAmount: 300,
      balance: 700,
      dueDate: "2026-10-10",
      status: "partial",
      invoiceNumber: "INV-2026-0001",
    },
  ],
  students: [],
  structures: [],
  sessions: [],
  classes: [],
};

describe("payment workspace queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid school identifiers without querying", async () => {
    await expect(getPaymentWorkspace("not-a-school")).resolves.toEqual({
      fees: [],
      transactions: [],
    });
    expect(getStudentFeeWorkspace).not.toHaveBeenCalled();
    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("returns school-scoped ledger rows with related receipts and reversible amounts", async () => {
    getStudentFeeWorkspace.mockResolvedValueOnce(feeWorkspace);
    const record = setupSelect([
      transactionRow(),
      transactionRow({
        id: REFUND_ID,
        receiptNumber: "RCPT-2026-BBBB",
        transactionType: "refund",
        amount: 200,
        relatedPaymentId: PAYMENT_ID,
        receiptSnapshot: {
          recordedBy: { id: ACTOR_ID, name: "Amina Accounts", role: "accounts" },
        },
      }),
      transactionRow({
        id: SECOND_PAYMENT_ID,
        receiptNumber: "RCPT-2026-CCCC",
        amount: 150,
      }),
      transactionRow({
        id: VOID_ID,
        receiptNumber: "RCPT-2026-DDDD",
        transactionType: "void",
        amount: 150,
        relatedPaymentId: SECOND_PAYMENT_ID,
      }),
    ]);

    const workspace = await getPaymentWorkspace(SCHOOL_ID);

    expect(getStudentFeeWorkspace).toHaveBeenCalledWith(SCHOOL_ID);
    expect(workspace.fees).toBe(feeWorkspace.fees);
    expect(workspace.transactions).toHaveLength(4);
    expect(workspace.transactions[0]).toMatchObject({
      id: PAYMENT_ID,
      transactionType: "payment",
      paidAt: "2026-12-01T10:00:00.000Z",
      relatedPaymentId: null,
      relatedReceiptNumber: null,
      recordedByName: "Amina Accounts",
      reversibleAmount: 300,
    });
    expect(workspace.transactions[1]).toMatchObject({
      id: REFUND_ID,
      transactionType: "refund",
      relatedPaymentId: PAYMENT_ID,
      relatedReceiptNumber: "RCPT-2026-AAAA",
      reversibleAmount: 0,
    });
    expect(workspace.transactions[2]).toMatchObject({
      id: SECOND_PAYMENT_ID,
      reversibleAmount: 0,
    });
    expect(workspace.transactions[3]).toMatchObject({
      id: VOID_ID,
      relatedReceiptNumber: "RCPT-2026-CCCC",
    });

    expect(record.fromTable).toBe("fee_payments");
    expect(record.joinTables).toEqual(
      expect.arrayContaining([
        "student_fees",
        "students",
        "users",
        "fee_structures",
        "fee_categories",
        "academic_sessions",
        "classes",
        "sections",
        "invoices",
      ]),
    );
    const params = [...record.joinConditions, ...record.conditions].flatMap(
      (condition) => paramsOf(condition),
    );
    expect(params).toContain(SCHOOL_ID);
    expect(params).not.toContain(OTHER_SCHOOL_ID);
    expect(record.orderByCalls).toBe(1);
  });

  it("handles empty legacy receipt snapshots safely", async () => {
    getStudentFeeWorkspace.mockResolvedValueOnce(feeWorkspace);
    setupSelect([
      transactionRow({
        receiptSnapshot: {},
        recordedById: null,
      }),
    ]);

    const workspace = await getPaymentWorkspace(SCHOOL_ID);

    expect(workspace.transactions[0]).toMatchObject({
      recordedById: null,
      recordedByName: null,
    });
  });
});
