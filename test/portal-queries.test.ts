import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import {
  getAuthorizedReceipt,
  getAuthorizedReceiptGlobal,
  getLinkedChildrenForParent,
  getParentChildPortalData,
  getParentLinkedStudent,
  getParentPortalProfile,
  getPortalStudentData,
  getStudentPortalData,
} from "@/lib/portal/queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const PARENT_USER_ID = "33333333-3333-4333-8333-333333333333";
const STUDENT_USER_ID = "55555555-5555-4555-8555-555555555555";
const OTHER_STUDENT_USER_ID = "66666666-6666-4666-8666-666666666666";
const STUDENT_ID = "77777777-7777-4777-8777-777777777777";
const SIBLING_STUDENT_ID = "88888888-8888-4888-8888-888888888888";
const RECEIPT_ID = "99999999-9999-4999-8999-999999999999";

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
  limitValue: unknown;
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
      limitValue: null,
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
      return Promise.resolve(rows);
    });
    chain.limit = vi.fn((value?: unknown) => {
      record.limitValue = value;
      return Promise.resolve(rows);
    });

    return chain;
  });

  return records;
}

const profileRow = {
  id: STUDENT_ID,
  userId: STUDENT_USER_ID,
  name: "Sara Khan",
  username: "sara.khan",
  email: "sara.khan@edusync23.local",
  admissionNumber: "ADM-2026-0001",
  className: "Grade 1",
  sectionName: "A",
  academicSessionName: "2026-2027",
  dateOfBirth: "2019-01-01",
  admissionDate: "2026-01-05",
  phone: null,
  address: null,
  status: "active",
};

const receiptRow = {
  id: RECEIPT_ID,
  receiptNumber: "RCPT-2026-0001",
  receiptSnapshot: {},
  transactionType: "payment",
  relatedPaymentId: null,
  amount: 500,
  method: "cash",
  paidAt: new Date("2026-02-01T10:00:00.000Z"),
  reference: "REF-1",
  notes: "Paid at front desk",
  schoolName: "EduSync 23",
  schoolCode: "EDUSYNC23",
  studentId: STUDENT_ID,
  studentUserId: STUDENT_USER_ID,
  studentName: "Sara Khan",
  admissionNumber: "ADM-2026-0001",
  className: "Grade 1",
  sectionName: "A",
  categoryName: "Tuition",
  structureName: "Monthly Tuition",
  academicSessionName: "2026-2027",
  invoiceNumber: "INV-2026-0001",
};

const immutableReceiptSnapshot = {
  receiptNumber: "RCPT-2026-SNAPSHOT",
  transactionType: "refund" as const,
  schoolId: SCHOOL_ID,
  schoolName: "Snapshot School",
  schoolCode: "SNAP",
  studentId: STUDENT_ID,
  studentName: "Original Student Name",
  admissionNumber: "ADM-ORIGINAL",
  className: "Grade 2",
  sectionName: "B",
  studentFeeId: "fee-snapshot",
  categoryName: "Original Category",
  structureName: "Original Structure",
  academicSessionName: "2025-2026",
  feeAmountDue: 1000,
  feeDiscount: 100,
  netDue: 900,
  dueDate: null,
  invoiceNumber: "INV-SNAPSHOT",
  amount: 100,
  method: "cash" as const,
  paidAt: "2026-02-01T10:00:00.000Z",
  reference: "REF-SNAPSHOT",
  notes: "Refund from snapshot",
  recordedBy: { id: "actor-1", name: "Amina Accounts", role: "accounts" },
  relatedPaymentId: "related-payment-id",
  relatedReceiptNumber: "RCPT-ORIGINAL",
  balanceAfter: 800,
  feeStatusAfter: "partial",
  invoiceStatusAfter: "partially_paid",
};

describe("portal queries access control", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid identifiers without querying the database", async () => {
    await expect(
      getPortalStudentData("not-a-uuid", STUDENT_ID),
    ).resolves.toBeNull();
    await expect(
      getParentPortalProfile(SCHOOL_ID, "not-a-user"),
    ).resolves.toBeNull();
    await expect(
      getLinkedChildrenForParent("not-a-school", PARENT_USER_ID),
    ).resolves.toEqual([]);
    await expect(
      getParentLinkedStudent(SCHOOL_ID, PARENT_USER_ID, "bad-student"),
    ).resolves.toBeNull();
    await expect(
      getParentChildPortalData(SCHOOL_ID, PARENT_USER_ID, "bad-student"),
    ).resolves.toBeNull();
    await expect(
      getStudentPortalData(SCHOOL_ID, "bad-user"),
    ).resolves.toBeNull();
    await expect(
      getAuthorizedReceipt(
        SCHOOL_ID,
        { id: STUDENT_USER_ID, role: "student" },
        "bad-receipt",
      ),
    ).resolves.toBeNull();
    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("scopes every student portal query to the school, student, and published results only", async () => {
    const records = setupSelects([
      [profileRow],
      [],
      [],
      [],
      [],
      [],
    ]);

    await getPortalStudentData(SCHOOL_ID, STUDENT_ID);

    expect(records).toHaveLength(6);
    expect(records[0]?.fromTable).toBe("students");
    expect(records[1]?.fromTable).toBe("student_attendance");
    expect(records[2]?.fromTable).toBe("exam_results");
    expect(records[3]?.fromTable).toBe("marks");
    expect(records[4]?.fromTable).toBe("student_fees");
    expect(records[5]?.fromTable).toBe("fee_payments");

    for (const record of records) {
      const params = conditionParams(record);
      expect(params, record.fromTable ?? "").toContain(SCHOOL_ID);
      expect(params, record.fromTable ?? "").toContain(STUDENT_ID);
      expect(params, record.fromTable ?? "").not.toContain(OTHER_SCHOOL_ID);
    }

    // Attendance, fees, and payments are not exam-scoped.
    expect(conditionParams(records[1]!)).not.toContain("published");
    expect(conditionParams(records[4]!)).not.toContain("published");
    expect(conditionParams(records[5]!)).not.toContain("published");

    // Results and marks only ever expose results whose publication state is published.
    expect(conditionParams(records[2]!)).toContain("published");
    expect(conditionParams(records[3]!)).toContain("published");
    expect(records[2]?.joinTables).toContain("exams");
    expect(records[3]?.joinTables).toEqual(
      expect.arrayContaining(["exam_schedules", "exams", "subjects", "exam_results"]),
    );
  });

  it("returns null when the student profile is outside the active school", async () => {
    const records = setupSelects([[]]);

    await expect(
      getPortalStudentData(SCHOOL_ID, STUDENT_ID),
    ).resolves.toBeNull();
    expect(records).toHaveLength(1);
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([STUDENT_ID, SCHOOL_ID]),
    );
  });

  it("computes attendance summaries and fee balances from scoped records", async () => {
    setupSelects([
      [profileRow],
      [
        { id: "a1", date: "2026-02-01", status: "present", remarks: null },
        { id: "a2", date: "2026-02-02", status: "absent", remarks: "Sick" },
        { id: "a3", date: "2026-02-03", status: "late", remarks: null },
        { id: "a4", date: "2026-02-04", status: "excused", remarks: null },
      ],
      [],
      [],
      [
        {
          id: "fee-1",
          categoryName: "Tuition",
          structureName: "Monthly Tuition",
          academicSessionName: "2026-2027",
          amountDue: 1000,
          discount: 100,
          dueDate: "2026-02-10",
          status: "partial",
        },
      ],
      [
        {
          id: "pay-1",
          receiptNumber: "RCPT-1",
          amount: 400,
          method: "cash",
          paidAt: new Date("2026-02-01T10:00:00.000Z"),
          reference: null,
          notes: null,
          studentFeeId: "fee-1",
          categoryName: "Tuition",
          structureName: "Monthly Tuition",
        },
      ],
    ]);

    const record = await getPortalStudentData(SCHOOL_ID, STUDENT_ID);

    expect(record?.attendance.summary).toEqual({
      total: 4,
      present: 1,
      absent: 1,
      late: 1,
      excused: 1,
    });
    expect(record?.fees[0]).toMatchObject({
      netDue: 900,
      paidAmount: 400,
      balance: 500,
    });
    expect(record?.payments[0]?.paidAt).toBe("2026-02-01T10:00:00.000Z");
  });

  it("nets refunds and voids in portal fee balances and keeps ledger transaction types", async () => {
    setupSelects([
      [profileRow],
      [],
      [],
      [],
      [
        {
          id: "fee-1",
          categoryName: "Tuition",
          structureName: "Monthly Tuition",
          academicSessionName: "2026-2027",
          amountDue: 1000,
          discount: 100,
          dueDate: "2026-02-10",
          status: "partial",
        },
      ],
      [
        {
          id: "pay-1",
          receiptNumber: "RCPT-1",
          transactionType: "payment",
          relatedPaymentId: null,
          amount: 500,
          method: "cash",
          paidAt: new Date("2026-02-01T10:00:00.000Z"),
          reference: null,
          notes: null,
          studentFeeId: "fee-1",
          categoryName: "Tuition",
          structureName: "Monthly Tuition",
        },
        {
          id: "refund-1",
          receiptNumber: "RCPT-2",
          transactionType: "refund",
          relatedPaymentId: "pay-1",
          amount: 200,
          method: "cash",
          paidAt: new Date("2026-02-02T10:00:00.000Z"),
          reference: null,
          notes: "Partial refund",
          studentFeeId: "fee-1",
          categoryName: "Tuition",
          structureName: "Monthly Tuition",
        },
        {
          id: "void-1",
          receiptNumber: "RCPT-3",
          transactionType: "void",
          relatedPaymentId: "pay-2",
          amount: 100,
          method: "cash",
          paidAt: new Date("2026-02-03T10:00:00.000Z"),
          reference: null,
          notes: "Voided entry",
          studentFeeId: "fee-1",
          categoryName: "Tuition",
          structureName: "Monthly Tuition",
        },
      ],
    ]);

    const record = await getPortalStudentData(SCHOOL_ID, STUDENT_ID);

    expect(record?.fees[0]).toMatchObject({
      netDue: 900,
      paidAmount: 200,
      balance: 700,
    });
    expect(record?.payments.map((payment) => payment.transactionType)).toEqual([
      "payment",
      "refund",
      "void",
    ]);
    expect(record?.payments[1]?.relatedPaymentId).toBe("pay-1");
  });

  it("loads only the parent's own profile scoped to the active school", async () => {
    const records = setupSelects([
      [
        {
          id: "parent-1",
          userId: PARENT_USER_ID,
          name: "Amina Khan",
          username: "parent.amina.khan.abc12345",
          email: "parent.amina.khan.abc12345@edusync23.parents.edusync23.local",
          userIsActive: true,
          phone: null,
          occupation: null,
          address: null,
        },
      ],
    ]);

    const profile = await getParentPortalProfile(SCHOOL_ID, PARENT_USER_ID);

    expect(profile?.userId).toBe(PARENT_USER_ID);
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("parents");
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, PARENT_USER_ID]),
    );
    expect(conditionParams(records[0]!)).not.toContain(OTHER_SCHOOL_ID);
  });

  it("lists only children linked to the authenticated parent in the active school", async () => {
    const records = setupSelects([
      [
        {
          id: STUDENT_ID,
          name: "Sara Khan",
          admissionNumber: "ADM-2026-0001",
          status: "active",
          relationship: "mother",
          isPrimary: true,
          className: "Grade 1",
          sectionName: "A",
        },
      ],
    ]);

    const children = await getLinkedChildrenForParent(
      SCHOOL_ID,
      PARENT_USER_ID,
    );

    expect(children).toHaveLength(1);
    expect(children[0]?.id).toBe(STUDENT_ID);
    expect(records[0]?.fromTable).toBe("student_parents");
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, PARENT_USER_ID]),
    );
    expect(conditionParams(records[0]!)).not.toContain(OTHER_SCHOOL_ID);
  });

  it("denies a sibling's records when the student is not linked to the parent", async () => {
    const records = setupSelects([[]]);

    const result = await getParentChildPortalData(
      SCHOOL_ID,
      PARENT_USER_ID,
      SIBLING_STUDENT_ID,
    );

    expect(result).toBeNull();
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("student_parents");
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, PARENT_USER_ID, SIBLING_STUDENT_ID]),
    );
    expect(conditionParams(records[0]!)).not.toContain(OTHER_SCHOOL_ID);
  });

  it("allows a parent to load only a child with a verified link in the active school", async () => {
    const records = setupSelects([
      [
        {
          studentId: STUDENT_ID,
          relationship: "mother",
          isPrimary: true,
        },
      ],
      [profileRow],
      [],
      [],
      [],
      [],
      [],
    ]);

    const result = await getParentChildPortalData(
      SCHOOL_ID,
      PARENT_USER_ID,
      STUDENT_ID,
    );

    expect(result?.link).toEqual({
      studentId: STUDENT_ID,
      relationship: "mother",
      isPrimary: true,
    });
    expect(result?.record.profile.id).toBe(STUDENT_ID);
    expect(records).toHaveLength(7);
    expect(records[0]?.fromTable).toBe("student_parents");
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, PARENT_USER_ID, STUDENT_ID]),
    );
    for (const record of records.slice(1)) {
      expect(conditionParams(record)).toContain(SCHOOL_ID);
      expect(conditionParams(record)).toContain(STUDENT_ID);
      expect(conditionParams(record)).not.toContain(OTHER_SCHOOL_ID);
    }
  });

  it("shows assigned dues and payments only for a parent's linked child", async () => {
    const records = setupSelects([
      [
        {
          studentId: STUDENT_ID,
          relationship: "mother",
          isPrimary: true,
        },
      ],
      [profileRow],
      [],
      [],
      [],
      [
        {
          id: "fee-1",
          categoryName: "Monthly Fee",
          structureName: "Grade 1 Monthly Tuition",
          academicSessionName: "2026-2027",
          amountDue: 1200,
          discount: 200,
          dueDate: "2026-10-10",
          status: "pending",
        },
      ],
      [
        {
          id: "pay-1",
          receiptNumber: "RCPT-2026-0001",
          amount: 300,
          method: "cash",
          paidAt: new Date("2026-10-01T10:00:00.000Z"),
          reference: null,
          notes: null,
          studentFeeId: "fee-1",
          categoryName: "Monthly Fee",
          structureName: "Grade 1 Monthly Tuition",
        },
      ],
    ]);

    const result = await getParentChildPortalData(
      SCHOOL_ID,
      PARENT_USER_ID,
      STUDENT_ID,
    );

    expect(result?.link.studentId).toBe(STUDENT_ID);
    expect(result?.record.fees).toEqual([
      expect.objectContaining({
        id: "fee-1",
        categoryName: "Monthly Fee",
        netDue: 1000,
        paidAmount: 300,
        balance: 700,
        status: "pending",
      }),
    ]);
    expect(result?.record.payments).toHaveLength(1);
    expect(result?.record.payments[0]).toMatchObject({
      id: "pay-1",
      receiptNumber: "RCPT-2026-0001",
      amount: 300,
      paidAt: "2026-10-01T10:00:00.000Z",
    });

    const feeQuery = records.find(
      (record) => record.fromTable === "student_fees",
    );
    const paymentQuery = records.find(
      (record) => record.fromTable === "fee_payments",
    );
    expect(feeQuery).toBeDefined();
    expect(paymentQuery).toBeDefined();
    expect(conditionParams(feeQuery!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID]),
    );
    expect(conditionParams(paymentQuery!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID]),
    );
    expect(conditionParams(feeQuery!)).not.toContain(OTHER_SCHOOL_ID);
    expect(conditionParams(paymentQuery!)).not.toContain(OTHER_SCHOOL_ID);
  });

  it("keeps parent child portal results and marks published-only", async () => {
    const records = setupSelects([
      [
        {
          studentId: STUDENT_ID,
          relationship: "mother",
          isPrimary: true,
        },
      ],
      [profileRow],
      [],
      [],
      [],
      [],
      [],
    ]);

    const result = await getParentChildPortalData(
      SCHOOL_ID,
      PARENT_USER_ID,
      STUDENT_ID,
    );

    expect(result?.record.profile.id).toBe(STUDENT_ID);
    expect(records).toHaveLength(7);

    const resultQuery = records.find(
      (record) => record.fromTable === "exam_results",
    );
    const marksQuery = records.find((record) => record.fromTable === "marks");

    expect(resultQuery).toBeDefined();
    expect(conditionParams(resultQuery!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID, "published"]),
    );
    expect(conditionParams(resultQuery!)).not.toContain("draft");
    expect(marksQuery).toBeDefined();
    expect(marksQuery?.joinTables).toContain("exam_results");
    expect(conditionParams(marksQuery!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID, "published"]),
    );
    expect(conditionParams(marksQuery!)).not.toContain("draft");
  });

  it("returns null when a linked child's profile is missing from the active school", async () => {
    setupSelects([
      [
        {
          studentId: STUDENT_ID,
          relationship: "mother",
          isPrimary: true,
        },
      ],
      [],
    ]);

    await expect(
      getParentChildPortalData(SCHOOL_ID, PARENT_USER_ID, STUDENT_ID),
    ).resolves.toBeNull();
  });

  it("resolves the student portal only from the authenticated student's own account", async () => {
    const missing = setupSelects([[]]);

    await expect(
      getStudentPortalData(SCHOOL_ID, STUDENT_USER_ID),
    ).resolves.toBeNull();
    expect(missing).toHaveLength(1);
    expect(missing[0]?.fromTable).toBe("students");
    expect(conditionParams(missing[0]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_USER_ID]),
    );

    const records = setupSelects([
      [{ id: STUDENT_ID }],
      [profileRow],
      [],
      [],
      [],
      [],
      [],
    ]);

    const result = await getStudentPortalData(SCHOOL_ID, STUDENT_USER_ID);

    expect(result?.profile.id).toBe(STUDENT_ID);
    expect(records).toHaveLength(7);
    expect(conditionParams(records[0]!)).toContain(STUDENT_USER_ID);
    expect(conditionParams(records[0]!)).not.toContain(OTHER_STUDENT_USER_ID);
    expect(conditionParams(records[1]!)).toContain(SCHOOL_ID);
  });

  it("prevents a student from reading another student's receipt", async () => {
    const records = setupSelects([
      [{ ...receiptRow, studentUserId: OTHER_STUDENT_USER_ID }],
    ]);

    await expect(
      getAuthorizedReceipt(
        SCHOOL_ID,
        { id: STUDENT_USER_ID, role: "student" },
        RECEIPT_ID,
      ),
    ).resolves.toBeNull();

    expect(records).toHaveLength(1);
    expect(conditionParams(records[0]!)).toEqual(
      expect.arrayContaining([RECEIPT_ID, SCHOOL_ID]),
    );
    expect(conditionParams(records[0]!)).not.toContain(OTHER_SCHOOL_ID);
  });

  it("allows a student to read their own receipt without exposing internal user ids", async () => {
    setupSelects([[receiptRow]]);

    const receipt = await getAuthorizedReceipt(
      SCHOOL_ID,
      { id: STUDENT_USER_ID, role: "student" },
      RECEIPT_ID,
    );

    expect(receipt).toMatchObject({
      id: RECEIPT_ID,
      receiptNumber: "RCPT-2026-0001",
      studentId: STUDENT_ID,
    });
    expect(receipt).not.toHaveProperty("studentUserId");
  });

  it("prevents a parent from reading a receipt for a student who is not linked to them", async () => {
    const records = setupSelects([
      [receiptRow],
      [],
    ]);

    await expect(
      getAuthorizedReceipt(
        SCHOOL_ID,
        { id: PARENT_USER_ID, role: "parent" },
        RECEIPT_ID,
      ),
    ).resolves.toBeNull();

    expect(records).toHaveLength(2);
    expect(records[1]?.fromTable).toBe("student_parents");
    expect(conditionParams(records[1]!)).toEqual(
      expect.arrayContaining([SCHOOL_ID, PARENT_USER_ID, STUDENT_ID]),
    );
    expect(conditionParams(records[1]!)).not.toContain(OTHER_SCHOOL_ID);
  });

  it("allows a parent to read a receipt for their verified linked child", async () => {
    setupSelects([
      [receiptRow],
      [
        {
          studentId: STUDENT_ID,
          relationship: "mother",
          isPrimary: true,
        },
      ],
    ]);

    const receipt = await getAuthorizedReceipt(
      SCHOOL_ID,
      { id: PARENT_USER_ID, role: "parent" },
      RECEIPT_ID,
    );

    expect(receipt?.id).toBe(RECEIPT_ID);
  });

  it("renders immutable snapshot values ahead of later live record changes", async () => {
    setupSelects([
      [
        {
          ...receiptRow,
          receiptSnapshot: immutableReceiptSnapshot,
          receiptNumber: "RCPT-LIVE-RENAMED",
          studentName: "Live Renamed Student",
          className: "Grade 10",
          amount: 999,
        },
      ],
    ]);

    const receipt = await getAuthorizedReceipt(
      SCHOOL_ID,
      { id: STUDENT_USER_ID, role: "student" },
      RECEIPT_ID,
    );

    expect(receipt).toMatchObject({
      id: RECEIPT_ID,
      studentId: STUDENT_ID,
      receiptNumber: "RCPT-2026-SNAPSHOT",
      transactionType: "refund",
      schoolName: "Snapshot School",
      schoolCode: "SNAP",
      studentName: "Original Student Name",
      admissionNumber: "ADM-ORIGINAL",
      className: "Grade 2",
      amount: 100,
      reference: "REF-SNAPSHOT",
      relatedPaymentId: "related-payment-id",
      relatedReceiptNumber: "RCPT-ORIGINAL",
      feeAmountDue: 1000,
      feeDiscount: 100,
      netDue: 900,
      balanceAfter: 800,
      feeStatusAfter: "partial",
      invoiceStatusAfter: "partially_paid",
      recordedByName: "Amina Accounts",
    });
    expect(receipt?.receiptSnapshot).toEqual(immutableReceiptSnapshot);
  });

  it("allows super admins to look up any school receipt globally", async () => {
    const records = setupSelects([[receiptRow]]);

    const receipt = await getAuthorizedReceiptGlobal(
      { id: "super-admin-user", role: "super_admin" },
      RECEIPT_ID,
    );

    expect(receipt).toMatchObject({
      id: RECEIPT_ID,
      receiptNumber: "RCPT-2026-0001",
      schoolName: "EduSync 23",
    });
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("fee_payments");
    expect(records[0]?.joinTables).toEqual(
      expect.arrayContaining([
        "schools",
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
    expect(conditionParams(records[0]!)).toContain(RECEIPT_ID);
    expect(conditionParams(records[0]!)).not.toContain(SCHOOL_ID);
    expect(conditionParams(records[0]!)).not.toContain(OTHER_SCHOOL_ID);
  });

  it("restricts global receipt lookup to super admins and validates ids", async () => {
    await expect(
      getAuthorizedReceiptGlobal(
        { id: "admin-user", role: "admin" },
        RECEIPT_ID,
      ),
    ).resolves.toBeNull();
    await expect(
      getAuthorizedReceiptGlobal(
        { id: "super-admin-user", role: "super_admin" },
        "bad-receipt",
      ),
    ).resolves.toBeNull();
    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("denies parent-child portal data and receipts across school boundaries", async () => {
    const childRecords = setupSelects([[]]);

    await expect(
      getParentChildPortalData(OTHER_SCHOOL_ID, PARENT_USER_ID, STUDENT_ID),
    ).resolves.toBeNull();
    expect(childRecords).toHaveLength(1);
    expect(childRecords[0]?.fromTable).toBe("student_parents");
    expect(conditionParams(childRecords[0]!)).toEqual(
      expect.arrayContaining([OTHER_SCHOOL_ID, PARENT_USER_ID, STUDENT_ID]),
    );
    expect(conditionParams(childRecords[0]!)).not.toContain(SCHOOL_ID);

    const parentReceiptRecords = setupSelects([[]]);

    await expect(
      getAuthorizedReceipt(
        OTHER_SCHOOL_ID,
        { id: PARENT_USER_ID, role: "parent" },
        RECEIPT_ID,
      ),
    ).resolves.toBeNull();
    expect(parentReceiptRecords).toHaveLength(1);
    expect(conditionParams(parentReceiptRecords[0]!)).toEqual(
      expect.arrayContaining([OTHER_SCHOOL_ID, RECEIPT_ID]),
    );
    expect(conditionParams(parentReceiptRecords[0]!)).not.toContain(SCHOOL_ID);

    const studentRecords = setupSelects([[]]);

    await expect(
      getStudentPortalData(OTHER_SCHOOL_ID, STUDENT_USER_ID),
    ).resolves.toBeNull();
    expect(studentRecords).toHaveLength(1);
    expect(studentRecords[0]?.fromTable).toBe("students");
    expect(conditionParams(studentRecords[0]!)).toEqual(
      expect.arrayContaining([OTHER_SCHOOL_ID, STUDENT_USER_ID]),
    );
    expect(conditionParams(studentRecords[0]!)).not.toContain(SCHOOL_ID);
  });

  it("denies roles without portal receipt scope and keeps receipt queries school-scoped", async () => {
    const teacherRecords = setupSelects([[receiptRow]]);

    await expect(
      getAuthorizedReceipt(
        SCHOOL_ID,
        { id: "teacher-user", role: "teacher" },
        RECEIPT_ID,
      ),
    ).resolves.toBeNull();
    expect(teacherRecords).toHaveLength(1);

    const crossSchoolRecords = setupSelects([[]]);

    await expect(
      getAuthorizedReceipt(
        OTHER_SCHOOL_ID,
        { id: "admin-user", role: "admin" },
        RECEIPT_ID,
      ),
    ).resolves.toBeNull();
    const params = conditionParams(crossSchoolRecords[0]!);
    expect(params).toContain(OTHER_SCHOOL_ID);
    expect(params).not.toContain(SCHOOL_ID);
  });
});
