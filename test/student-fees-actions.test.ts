import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const dbTransaction = vi.hoisted(() => vi.fn());
const requireFeesManager = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { transaction: dbTransaction },
}));
vi.mock("@/lib/fees/access", () => ({
  requireFeesManager,
  FEES_GUEST_READ_ONLY_MESSAGE:
    "Guest preview mode is read-only. Sign in as an Accounts user to manage fee setup and student dues.",
}));
vi.mock("next/cache", () => ({
  revalidatePath,
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { PermissionDeniedError } from "@/lib/auth/permissions";
import {
  auditLogs,
  feeCategories,
  feePayments,
  feeStructures,
  invoices,
  studentFees,
  students,
} from "@/lib/db/schema";
import {
  assignStudentFeesAction,
  deleteStudentFeeAction,
  generateStudentFeesAction,
  updateStudentFeeAction,
} from "@/lib/fees/actions";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const STRUCTURE_ID = "44444444-4444-4444-8444-444444444444";
const STRUCTURE_B_ID = "45454545-4545-4545-8545-454545454545";
const SESSION_ID = "66666666-6666-4666-8666-666666666666";
const OTHER_SESSION_ID = "67676767-6767-4767-8767-676767676767";
const CLASS_ID = "77777777-7777-4777-8777-777777777777";
const OTHER_CLASS_ID = "78787878-7878-4787-8787-787878787878";
const STUDENT_ONE_ID = "88888888-8888-4888-8888-888888888888";
const STUDENT_TWO_ID = "89898989-8989-4989-8989-898989898989";
const FEE_ID = "99999999-9999-4999-8999-999999999999";
const PAYMENT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const GUEST_MESSAGE =
  "Guest preview mode is read-only. Sign in as an Accounts user to manage fee setup and student dues.";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  if (!condition) {
    return [];
  }

  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

type SelectRecord = {
  rows: unknown[];
  fromTable: string | null;
  joinTables: string[];
  joinConditions: unknown[];
  conditions: unknown[];
};
type WriteRecord = { table: unknown; values?: unknown };
type UpdateRecord = WriteRecord & { condition?: unknown };

function conditionParams(record: SelectRecord): unknown[] {
  return [...record.joinConditions, ...record.conditions].flatMap(
    (condition) => paramsOf(condition),
  );
}

function createdId(index: number): string {
  return `bbbbbbbb-bbbb-4bbb-8bbb-${String(index + 1).padStart(12, "0")}`;
}

function createTx(selectResults: unknown[][]) {
  const queue = [...selectResults];
  const selects: SelectRecord[] = [];
  const inserts: WriteRecord[] = [];
  const updates: UpdateRecord[] = [];
  const deletes: Array<{ table: unknown; condition?: unknown }> = [];

  const select = vi.fn(() => {
    const record: SelectRecord = {
      rows: queue.shift() ?? [],
      fromTable: null,
      joinTables: [],
      joinConditions: [],
      conditions: [],
    };
    selects.push(record);
    const resolved = Promise.resolve(record.rows);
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
    chain.orderBy = vi.fn(() => resolved);
    chain.limit = vi.fn(() => resolved);
    chain.then = resolved.then.bind(resolved);

    return chain;
  });

  const insert = vi.fn((table: unknown) => ({
    values: vi.fn((values: unknown) => {
      inserts.push({ table, values });
      const rows = Array.isArray(values)
        ? values.map((value, index) => ({
            id: createdId(index),
            ...(value as Record<string, unknown>),
          }))
        : [{ id: createdId(0), ...(values as Record<string, unknown>) }];

      return Object.assign(Promise.resolve(rows), {
        returning: vi.fn(async () => rows),
      });
    }),
  }));

  const update = vi.fn((table: unknown) => ({
    set: vi.fn((values: Record<string, unknown>) => ({
      where: vi.fn(async (condition?: unknown) => {
        updates.push({ table, values, condition });
      }),
    })),
  }));

  const deleteRow = vi.fn((table: unknown) => ({
    where: vi.fn(async (condition?: unknown) => {
      deletes.push({ table, condition });
    }),
  }));

  return {
    tx: { select, insert, update, delete: deleteRow },
    selects,
    inserts,
    updates,
    deletes,
  };
}

function mockTransaction(transaction: ReturnType<typeof createTx>) {
  (dbTransaction as unknown as Mock).mockImplementationOnce(
    async (callback: (tx: unknown) => unknown) => callback(transaction.tx),
  );
}

function actor(
  schoolId = SCHOOL_ID,
  role: "accounts" | "super_admin" = "accounts",
) {
  return {
    id: ACTOR_ID,
    role,
    schoolId,
    isGuest: false,
    scope: { schoolId, isSuperAdmin: role === "super_admin" },
  };
}

function formData(
  values: Record<string, string>,
  arrays: Record<string, string[]> = {},
) {
  const data = new FormData();

  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }

  for (const [key, entries] of Object.entries(arrays)) {
    for (const entry of entries) {
      data.append(key, entry);
    }
  }

  return data;
}

function assignForm({
  feeStructureId = STRUCTURE_ID,
  studentIds = [STUDENT_ONE_ID],
  dueDate = "",
  discount = "0",
}: {
  feeStructureId?: string;
  studentIds?: string[];
  dueDate?: string;
  discount?: string;
} = {}) {
  return formData(
    { feeStructureId, dueDate, discount },
    { studentIds },
  );
}

function generateForm({
  academicSessionId = SESSION_ID,
  classId = "",
}: {
  academicSessionId?: string;
  classId?: string;
} = {}) {
  return formData({ academicSessionId, classId });
}

function updateForm({
  id = FEE_ID,
  discount = "100",
  dueDate = "2026-11-01",
  status = "pending",
}: {
  id?: string;
  discount?: string;
  dueDate?: string;
  status?: string;
} = {}) {
  return formData({ id, discount, dueDate, status });
}

function structureRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: STRUCTURE_ID,
    amount: 1200,
    dueDate: "2026-10-10",
    classId: null,
    isActive: true,
    categoryIsActive: true,
    ...overrides,
  };
}

function studentRecord(
  overrides: Record<string, unknown> = {},
) {
  return {
    id: STUDENT_ONE_ID,
    classId: CLASS_ID,
    status: "active",
    ...overrides,
  };
}

function studentFeeRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: FEE_ID,
    schoolId: SCHOOL_ID,
    studentId: STUDENT_ONE_ID,
    feeStructureId: STRUCTURE_ID,
    amountDue: 1200,
    discount: 0,
    dueDate: "2026-10-10",
    status: "pending",
    ...overrides,
  };
}

function insertedValues(
  transaction: ReturnType<typeof createTx>,
  table: unknown,
) {
  return transaction.inserts.find((record) => record.table === table)?.values;
}

function expectStudentFeeRevalidation() {
  expect(revalidatePath).toHaveBeenCalledWith("/student-fees");
  expect(revalidatePath).toHaveBeenCalledWith("/fees");
  expect(revalidatePath).toHaveBeenCalledWith("/accounts");
  expect(revalidatePath).toHaveBeenCalledWith("/student");
  expect(revalidatePath).toHaveBeenCalledWith("/parent");
}

describe("student fee actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbTransaction.mockReset();
    requireFeesManager.mockResolvedValue(actor());
  });

  describe("guest preview and permissions", () => {
    it("blocks all student fee mutations in guest preview mode", async () => {
      requireFeesManager.mockResolvedValue(null);

      const assign = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm(),
      );
      const generate = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm(),
      );
      const update = await updateStudentFeeAction(
        INITIAL_ACADEMIC_FORM_STATE,
        updateForm(),
      );
      const remove = await deleteStudentFeeAction(FEE_ID);

      for (const result of [assign, generate, update, remove]) {
        expect(result.status).toBe("error");
        expect(result.message).toBe(GUEST_MESSAGE);
      }
      expect(dbTransaction).not.toHaveBeenCalled();
    });

    it("propagates direct permission denial for non-finance roles", async () => {
      requireFeesManager.mockRejectedValueOnce(
        new PermissionDeniedError("finance.manage"),
      );

      await expect(
        assignStudentFeesAction(
          INITIAL_ACADEMIC_FORM_STATE,
          assignForm(),
        ),
      ).rejects.toBeInstanceOf(PermissionDeniedError);
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("assignStudentFeesAction", () => {
    it("assigns an active structure to school-scoped students with invoices and audit logs", async () => {
      const transaction = createTx([
        [structureRecord()],
        [
          studentRecord(),
          studentRecord({
            id: STUDENT_TWO_ID,
            classId: OTHER_CLASS_ID,
          }),
        ],
        [],
      ]);
      mockTransaction(transaction);

      const state = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm({
          studentIds: [STUDENT_ONE_ID, STUDENT_TWO_ID],
          discount: "100",
        }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Assigned 2 student fee dues.",
      });
      expect(transaction.selects).toHaveLength(3);
      expect(transaction.selects[0]?.fromTable).toBe("fee_structures");
      expect(transaction.selects[0]?.joinTables).toEqual([
        "fee_categories",
      ]);
      expect(conditionParams(transaction.selects[0]!)).toEqual(
        expect.arrayContaining([STRUCTURE_ID, SCHOOL_ID]),
      );
      expect(conditionParams(transaction.selects[1]!)).toEqual(
        expect.arrayContaining([
          SCHOOL_ID,
          STUDENT_ONE_ID,
          STUDENT_TWO_ID,
        ]),
      );
      expect(conditionParams(transaction.selects[2]!)).toEqual(
        expect.arrayContaining([
          SCHOOL_ID,
          STRUCTURE_ID,
          STUDENT_ONE_ID,
          STUDENT_TWO_ID,
        ]),
      );
      for (const select of transaction.selects) {
        expect(conditionParams(select)).not.toContain(OTHER_SCHOOL_ID);
      }

      const feeValues = insertedValues(transaction, studentFees);
      expect(feeValues).toEqual([
        {
          schoolId: SCHOOL_ID,
          studentId: STUDENT_ONE_ID,
          feeStructureId: STRUCTURE_ID,
          amountDue: 1200,
          discount: 100,
          dueDate: "2026-10-10",
          status: "pending",
        },
        {
          schoolId: SCHOOL_ID,
          studentId: STUDENT_TWO_ID,
          feeStructureId: STRUCTURE_ID,
          amountDue: 1200,
          discount: 100,
          dueDate: "2026-10-10",
          status: "pending",
        },
      ]);

      const invoiceValues = insertedValues(transaction, invoices);
      expect(invoiceValues).toEqual([
        expect.objectContaining({
          schoolId: SCHOOL_ID,
          studentFeeId: createdId(0),
          amount: 1100,
          dueDate: "2026-10-10",
          status: "issued",
        }),
        expect.objectContaining({
          schoolId: SCHOOL_ID,
          studentFeeId: createdId(1),
          amount: 1100,
          dueDate: "2026-10-10",
          status: "issued",
        }),
      ]);
      expect(
        Array.isArray(invoiceValues) &&
          invoiceValues.map((invoice) => invoice.invoiceNumber),
      ).toEqual([
        expect.stringMatching(/^INV-\d{4}-[A-F0-9]{8}$/),
        expect.stringMatching(/^INV-\d{4}-[A-F0-9]{8}$/),
      ]);

      const auditValues = insertedValues(transaction, auditLogs);
      expect(auditValues).toEqual([
        expect.objectContaining({
          schoolId: SCHOOL_ID,
          actorId: ACTOR_ID,
          action: "student_fee.assigned",
          entityType: "student_fee",
          entityId: createdId(0),
          metadata: {
            studentId: STUDENT_ONE_ID,
            feeStructureId: STRUCTURE_ID,
            amountDue: 1200,
            discount: 100,
            dueDate: "2026-10-10",
            status: "pending",
          },
        }),
        expect.objectContaining({
          entityId: createdId(1),
          metadata: expect.objectContaining({
            studentId: STUDENT_TWO_ID,
          }),
        }),
      ]);
      expectStudentFeeRevalidation();
    });

    it("skips existing assignments and uses an explicit due date", async () => {
      const transaction = createTx([
        [structureRecord({ dueDate: null })],
        [
          studentRecord(),
          studentRecord({ id: STUDENT_TWO_ID }),
        ],
        [{ studentId: STUDENT_ONE_ID }],
      ]);
      mockTransaction(transaction);

      const state = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm({
          studentIds: [STUDENT_ONE_ID, STUDENT_TWO_ID],
          dueDate: "2026-12-15",
        }),
      );

      expect(state).toEqual({
        status: "success",
        message:
          "Assigned 1 student fee due; skipped 1 existing assignment.",
      });
      expect(insertedValues(transaction, studentFees)).toEqual([
        expect.objectContaining({
          studentId: STUDENT_TWO_ID,
          dueDate: "2026-12-15",
        }),
      ]);
      expect(insertedValues(transaction, auditLogs)).toHaveLength(1);
    });

    it("marks a fully discounted assignment as waived with a zero invoice", async () => {
      const transaction = createTx([
        [structureRecord()],
        [studentRecord()],
        [],
      ]);
      mockTransaction(transaction);

      const state = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm({ discount: "1200" }),
      );

      expect(state.status).toBe("success");
      expect(insertedValues(transaction, studentFees)).toEqual([
        expect.objectContaining({
          discount: 1200,
          status: "waived",
        }),
      ]);
      expect(insertedValues(transaction, invoices)).toEqual([
        expect.objectContaining({ amount: 0 }),
      ]);
    });

    it("rejects missing, inactive, cross-school, or mismatched records", async () => {
      const inactiveStructure = createTx([
        [structureRecord({ isActive: false })],
      ]);
      mockTransaction(inactiveStructure);
      const inactiveState = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm(),
      );
      expect(inactiveState.status).toBe("error");
      expect(inactiveState.message).toContain("no longer exists or is inactive");
      expect(inactiveStructure.inserts).toHaveLength(0);

      const inactiveCategory = createTx([
        [structureRecord({ categoryIsActive: false })],
      ]);
      mockTransaction(inactiveCategory);
      const categoryState = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm(),
      );
      expect(categoryState.status).toBe("error");
      expect(categoryState.message).toContain("inactive");

      const missingStructure = createTx([[]]);
      mockTransaction(missingStructure);
      const missingState = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm(),
      );
      expect(missingState.status).toBe("error");
      expect(missingState.fieldErrors?.feeStructureId).toContain("active");

      const inactiveStudent = createTx([
        [structureRecord()],
        [studentRecord({ status: "inactive" })],
      ]);
      mockTransaction(inactiveStudent);
      const studentState = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm(),
      );
      expect(studentState.status).toBe("error");
      expect(studentState.fieldErrors?.studentIds).toContain("active");

      const classMismatch = createTx([
        [structureRecord({ classId: CLASS_ID })],
        [studentRecord({ classId: OTHER_CLASS_ID })],
      ]);
      mockTransaction(classMismatch);
      const classState = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm(),
      );
      expect(classState.status).toBe("error");
      expect(classState.message).toContain("selected class");
      expect(classMismatch.inserts).toHaveLength(0);
    });

    it("rejects discounts above the structure amount before loading students", async () => {
      const transaction = createTx([[structureRecord()]]);
      mockTransaction(transaction);

      const state = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm({ discount: "1201" }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.discount).toContain("exceed");
      expect(transaction.selects).toHaveLength(1);
      expect(transaction.inserts).toHaveLength(0);
    });

    it("rejects all-duplicate assignments and unique constraint races", async () => {
      const duplicate = createTx([
        [structureRecord()],
        [studentRecord()],
        [{ studentId: STUDENT_ONE_ID }],
      ]);
      mockTransaction(duplicate);
      const duplicateState = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm(),
      );
      expect(duplicateState.status).toBe("error");
      expect(duplicateState.message).toContain("already have");
      expect(duplicate.inserts).toHaveLength(0);

      (dbTransaction as unknown as Mock).mockRejectedValueOnce({
        code: "23505",
      });
      const raceState = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm(),
      );
      expect(raceState.status).toBe("error");
      expect(raceState.message).toContain("already have");
    });

    it("validates assignment input before opening a transaction", async () => {
      const missingStudents = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm({ studentIds: [] }),
      );
      const badStructure = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm({ feeStructureId: "bad" }),
      );
      const badDate = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm({ dueDate: "10/10/2026" }),
      );
      const negativeDiscount = await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm({ discount: "-5" }),
      );

      for (const result of [
        missingStudents,
        badStructure,
        badDate,
        negativeDiscount,
      ]) {
        expect(result.status).toBe("error");
      }
      expect(missingStudents.fieldErrors?.studentIds).toBeDefined();
      expect(badStructure.fieldErrors?.feeStructureId).toBeDefined();
      expect(badDate.fieldErrors?.dueDate).toBeDefined();
      expect(negativeDiscount.fieldErrors?.discount).toBeDefined();
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("generateStudentFeesAction", () => {
    it("generates missing dues for matching school-wide and class-specific structures", async () => {
      const transaction = createTx([
        [{ id: SESSION_ID }],
        [{ id: CLASS_ID, academicSessionId: SESSION_ID }],
        [
          {
            id: STRUCTURE_ID,
            amount: 500,
            dueDate: "2026-09-01",
            classId: null,
          },
          {
            id: STRUCTURE_B_ID,
            amount: 800,
            dueDate: null,
            classId: CLASS_ID,
          },
        ],
        [
          { id: STUDENT_ONE_ID, classId: CLASS_ID },
          { id: STUDENT_TWO_ID, classId: OTHER_CLASS_ID },
        ],
        [
          {
            studentId: STUDENT_ONE_ID,
            feeStructureId: STRUCTURE_ID,
          },
        ],
      ]);
      mockTransaction(transaction);

      const state = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm({ classId: CLASS_ID }),
      );

      expect(state).toEqual({
        status: "success",
        message:
          "Generated 2 student fee dues and skipped 1 existing assignment.",
      });
      expect(transaction.selects).toHaveLength(5);
      expect(transaction.selects[0]?.fromTable).toBe("academic_sessions");
      expect(transaction.selects[1]?.fromTable).toBe("classes");
      expect(transaction.selects[2]?.fromTable).toBe("fee_structures");
      expect(transaction.selects[2]?.joinTables).toEqual([
        "fee_categories",
      ]);
      expect(transaction.selects[3]?.fromTable).toBe("students");
      expect(transaction.selects[4]?.fromTable).toBe("student_fees");
      expect(conditionParams(transaction.selects[0]!)).toEqual(
        expect.arrayContaining([SESSION_ID, SCHOOL_ID]),
      );
      expect(conditionParams(transaction.selects[1]!)).toEqual(
        expect.arrayContaining([CLASS_ID, SCHOOL_ID]),
      );
      expect(conditionParams(transaction.selects[2]!)).toEqual(
        expect.arrayContaining([SCHOOL_ID, SESSION_ID]),
      );
      expect(conditionParams(transaction.selects[3]!)).toEqual(
        expect.arrayContaining([SCHOOL_ID, "active", CLASS_ID]),
      );
      expect(conditionParams(transaction.selects[4]!)).toEqual(
        expect.arrayContaining([
          SCHOOL_ID,
          STUDENT_ONE_ID,
          STUDENT_TWO_ID,
          STRUCTURE_ID,
          STRUCTURE_B_ID,
        ]),
      );
      for (const select of transaction.selects) {
        expect(conditionParams(select)).not.toContain(OTHER_SCHOOL_ID);
      }

      expect(insertedValues(transaction, studentFees)).toEqual([
        {
          schoolId: SCHOOL_ID,
          studentId: STUDENT_ONE_ID,
          feeStructureId: STRUCTURE_B_ID,
          amountDue: 800,
          discount: 0,
          dueDate: null,
          status: "pending",
        },
        {
          schoolId: SCHOOL_ID,
          studentId: STUDENT_TWO_ID,
          feeStructureId: STRUCTURE_ID,
          amountDue: 500,
          discount: 0,
          dueDate: "2026-09-01",
          status: "pending",
        },
      ]);

      const invoiceValues = insertedValues(transaction, invoices);
      expect(invoiceValues).toEqual([
        expect.objectContaining({
          schoolId: SCHOOL_ID,
          studentFeeId: createdId(0),
          amount: 800,
          dueDate: null,
          status: "issued",
        }),
        expect.objectContaining({
          schoolId: SCHOOL_ID,
          studentFeeId: createdId(1),
          amount: 500,
          dueDate: "2026-09-01",
          status: "issued",
        }),
      ]);
      expect(insertedValues(transaction, auditLogs)).toEqual({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "student_fee.generated",
        entityType: "student_fee",
        entityId: null,
        metadata: {
          academicSessionId: SESSION_ID,
          classId: CLASS_ID,
          structureIds: [STRUCTURE_ID, STRUCTURE_B_ID],
          createdCount: 2,
          skippedCount: 1,
        },
      });
      expectStudentFeeRevalidation();
    });

    it("generates dues across all active students when no class is selected", async () => {
      const transaction = createTx([
        [{ id: SESSION_ID }],
        [
          {
            id: STRUCTURE_ID,
            amount: 500,
            dueDate: "2026-09-01",
            classId: null,
          },
        ],
        [{ id: STUDENT_ONE_ID, classId: CLASS_ID }],
        [],
      ]);
      mockTransaction(transaction);

      const state = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm(),
      );

      expect(state).toEqual({
        status: "success",
        message: "Generated 1 student fee due.",
      });
      expect(transaction.selects).toHaveLength(4);
      expect(transaction.selects[1]?.fromTable).toBe("fee_structures");
      expect(conditionParams(transaction.selects[2]!)).not.toContain(
        CLASS_ID,
      );
      expect(insertedValues(transaction, auditLogs)).toMatchObject({
        metadata: {
          academicSessionId: SESSION_ID,
          classId: null,
          createdCount: 1,
          skippedCount: 0,
        },
      });
    });

    it("rejects invalid sessions, cross-school classes, and mismatched sessions", async () => {
      const missingSession = createTx([[]]);
      mockTransaction(missingSession);
      const sessionState = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm(),
      );
      expect(sessionState.status).toBe("error");
      expect(sessionState.fieldErrors?.academicSessionId).toContain(
        "no longer exists",
      );

      const missingClass = createTx([
        [{ id: SESSION_ID }],
        [],
      ]);
      mockTransaction(missingClass);
      const missingClassState = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm({ classId: CLASS_ID }),
      );
      expect(missingClassState.status).toBe("error");
      expect(missingClassState.fieldErrors?.classId).toContain(
        "no longer exists",
      );

      const wrongSession = createTx([
        [{ id: SESSION_ID }],
        [{ id: CLASS_ID, academicSessionId: OTHER_SESSION_ID }],
      ]);
      mockTransaction(wrongSession);
      const wrongSessionState = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm({ classId: CLASS_ID }),
      );
      expect(wrongSessionState.status).toBe("error");
      expect(wrongSessionState.fieldErrors?.classId).toContain(
        "academic session",
      );
      expect(wrongSession.inserts).toHaveLength(0);
    });

    it("rejects sessions without active structures or classes without active students", async () => {
      const noStructures = createTx([
        [{ id: SESSION_ID }],
        [],
      ]);
      mockTransaction(noStructures);
      const noStructuresState = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm(),
      );
      expect(noStructuresState.status).toBe("error");
      expect(noStructuresState.message).toContain(
        "No active fee structures",
      );

      const noStudents = createTx([
        [{ id: SESSION_ID }],
        [
          {
            id: STRUCTURE_ID,
            amount: 500,
            dueDate: "2026-09-01",
            classId: null,
          },
        ],
        [],
      ]);
      mockTransaction(noStudents);
      const noStudentsState = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm(),
      );
      expect(noStudentsState.status).toBe("error");
      expect(noStudentsState.message).toContain("No active students");
    });

    it("rejects unmatched pairs, all-duplicate dues, races, and invalid input", async () => {
      const unmatched = createTx([
        [{ id: SESSION_ID }],
        [
          {
            id: STRUCTURE_ID,
            amount: 500,
            dueDate: "2026-09-01",
            classId: OTHER_CLASS_ID,
          },
        ],
        [{ id: STUDENT_ONE_ID, classId: CLASS_ID }],
      ]);
      mockTransaction(unmatched);
      const unmatchedState = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm(),
      );
      expect(unmatchedState.status).toBe("error");
      expect(unmatchedState.message).toContain("No active fee structures match");

      const duplicate = createTx([
        [{ id: SESSION_ID }],
        [
          {
            id: STRUCTURE_ID,
            amount: 500,
            dueDate: "2026-09-01",
            classId: null,
          },
        ],
        [{ id: STUDENT_ONE_ID, classId: CLASS_ID }],
        [
          {
            studentId: STUDENT_ONE_ID,
            feeStructureId: STRUCTURE_ID,
          },
        ],
      ]);
      mockTransaction(duplicate);
      const duplicateState = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm(),
      );
      expect(duplicateState.status).toBe("error");
      expect(duplicateState.message).toContain("already have");
      expect(duplicate.inserts).toHaveLength(0);

      (dbTransaction as unknown as Mock).mockRejectedValueOnce({
        code: "23505",
      });
      const raceState = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm(),
      );
      expect(raceState.status).toBe("error");
      expect(raceState.message).toContain("already have");

      const badSession = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm({ academicSessionId: "bad" }),
      );
      const badClass = await generateStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        generateForm({ classId: "bad" }),
      );
      expect(badSession.fieldErrors?.academicSessionId).toBeDefined();
      expect(badClass.fieldErrors?.classId).toBeDefined();
      expect(dbTransaction).toHaveBeenCalledTimes(3);
    });
  });

  describe("updateStudentFeeAction", () => {
    it("updates discount, due date, status, invoice, and audit history", async () => {
      const transaction = createTx([
        [studentFeeRecord()],
        [],
      ]);
      mockTransaction(transaction);

      const state = await updateStudentFeeAction(
        INITIAL_ACADEMIC_FORM_STATE,
        updateForm({ discount: "200", dueDate: "2026-11-15" }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Student fee updated.",
      });
      expect(transaction.selects).toHaveLength(2);
      expect(transaction.selects[0]?.fromTable).toBe("student_fees");
      expect(transaction.selects[1]?.fromTable).toBe("fee_payments");
      expect(conditionParams(transaction.selects[0]!)).toEqual(
        expect.arrayContaining([FEE_ID, SCHOOL_ID]),
      );
      expect(conditionParams(transaction.selects[1]!)).toEqual(
        expect.arrayContaining([SCHOOL_ID, FEE_ID]),
      );
      expect(transaction.updates).toHaveLength(2);
      expect(transaction.updates[0]?.table).toBe(studentFees);
      expect(transaction.updates[0]?.values).toMatchObject({
        discount: 200,
        dueDate: "2026-11-15",
        status: "pending",
      });
      expect(paramsOf(transaction.updates[0]?.condition)).toEqual(
        expect.arrayContaining([FEE_ID, SCHOOL_ID]),
      );
      expect(transaction.updates[1]?.table).toBe(invoices);
      expect(transaction.updates[1]?.values).toMatchObject({
        amount: 1000,
        dueDate: "2026-11-15",
      });
      expect(paramsOf(transaction.updates[1]?.condition)).toEqual(
        expect.arrayContaining([FEE_ID, SCHOOL_ID]),
      );
      expect(insertedValues(transaction, auditLogs)).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "student_fee.updated",
        entityType: "student_fee",
        entityId: FEE_ID,
        metadata: {
          previous: {
            discount: 0,
            dueDate: "2026-10-10",
            status: "pending",
          },
          current: {
            discount: 200,
            dueDate: "2026-11-15",
            status: "pending",
          },
        },
      });
      expectStudentFeeRevalidation();
    });

    it("waives a fee by applying a full discount and zero invoice balance", async () => {
      const transaction = createTx([
        [studentFeeRecord()],
        [],
      ]);
      mockTransaction(transaction);

      const state = await updateStudentFeeAction(
        INITIAL_ACADEMIC_FORM_STATE,
        updateForm({ discount: "0", status: "waived" }),
      );

      expect(state.status).toBe("success");
      expect(transaction.updates[0]?.values).toMatchObject({
        discount: 1200,
        status: "waived",
      });
      expect(transaction.updates[1]?.values).toMatchObject({ amount: 0 });
      expect(insertedValues(transaction, auditLogs)).toMatchObject({
        metadata: {
          current: {
            discount: 1200,
            status: "waived",
          },
        },
      });
    });

    it("rejects missing fees, over-discounts, and fees with recorded payments", async () => {
      const missing = createTx([[]]);
      mockTransaction(missing);
      const missingState = await updateStudentFeeAction(
        INITIAL_ACADEMIC_FORM_STATE,
        updateForm(),
      );
      expect(missingState.status).toBe("error");
      expect(missingState.message).toBe("The student fee no longer exists.");
      expect(missing.updates).toHaveLength(0);

      const overDiscount = createTx([
        [studentFeeRecord()],
      ]);
      mockTransaction(overDiscount);
      const overDiscountState = await updateStudentFeeAction(
        INITIAL_ACADEMIC_FORM_STATE,
        updateForm({ discount: "1201" }),
      );
      expect(overDiscountState.status).toBe("error");
      expect(overDiscountState.fieldErrors?.discount).toContain("exceed");
      expect(overDiscount.updates).toHaveLength(0);

      const paid = createTx([
        [studentFeeRecord({ status: "partial" })],
        [{ id: PAYMENT_ID }],
      ]);
      mockTransaction(paid);
      const paidState = await updateStudentFeeAction(
        INITIAL_ACADEMIC_FORM_STATE,
        updateForm(),
      );
      expect(paidState.status).toBe("error");
      expect(paidState.message).toContain("recorded payments");
      expect(paid.updates).toHaveLength(0);
      expect(paid.inserts).toHaveLength(0);
      expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("validates identifiers and form fields before querying", async () => {
      const badId = await updateStudentFeeAction(
        INITIAL_ACADEMIC_FORM_STATE,
        updateForm({ id: "bad" }),
      );
      const negativeDiscount = await updateStudentFeeAction(
        INITIAL_ACADEMIC_FORM_STATE,
        updateForm({ discount: "-5" }),
      );
      const invalidStatus = await updateStudentFeeAction(
        INITIAL_ACADEMIC_FORM_STATE,
        updateForm({ status: "paid" }),
      );
      const invalidDate = await updateStudentFeeAction(
        INITIAL_ACADEMIC_FORM_STATE,
        updateForm({ dueDate: "not-a-date" }),
      );

      expect(badId.status).toBe("error");
      expect(negativeDiscount.fieldErrors?.discount).toBeDefined();
      expect(invalidStatus.fieldErrors?.status).toBeDefined();
      expect(invalidDate.fieldErrors?.dueDate).toBeDefined();
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("deleteStudentFeeAction", () => {
    it("deletes an unpaid student fee and records an audit entry", async () => {
      const transaction = createTx([
        [studentFeeRecord()],
        [],
      ]);
      mockTransaction(transaction);

      const result = await deleteStudentFeeAction(FEE_ID);

      expect(result).toEqual({
        status: "success",
        message: "Student fee assignment was deleted.",
      });
      expect(transaction.deletes).toHaveLength(1);
      expect(transaction.deletes[0]?.table).toBe(studentFees);
      expect(paramsOf(transaction.deletes[0]?.condition)).toEqual(
        expect.arrayContaining([FEE_ID, SCHOOL_ID]),
      );
      expect(insertedValues(transaction, auditLogs)).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "student_fee.deleted",
        entityType: "student_fee",
        entityId: FEE_ID,
        metadata: {
          studentId: STUDENT_ONE_ID,
          feeStructureId: STRUCTURE_ID,
          amountDue: 1200,
          discount: 0,
          dueDate: "2026-10-10",
          status: "pending",
        },
      });
      expectStudentFeeRevalidation();
    });

    it("blocks deletion when payments exist and rejects missing or invalid ids", async () => {
      const paid = createTx([
        [studentFeeRecord({ status: "partial" })],
        [{ id: PAYMENT_ID }],
      ]);
      mockTransaction(paid);
      const paidResult = await deleteStudentFeeAction(FEE_ID);
      expect(paidResult.status).toBe("error");
      expect(paidResult.message).toContain("recorded payments");
      expect(paid.deletes).toHaveLength(0);
      expect(paid.inserts).toHaveLength(0);
      expect(revalidatePath).not.toHaveBeenCalled();

      const missing = createTx([[]]);
      mockTransaction(missing);
      const missingResult = await deleteStudentFeeAction(FEE_ID);
      expect(missingResult).toEqual({
        status: "error",
        message: "The student fee no longer exists.",
      });
      expect(missing.deletes).toHaveLength(0);

      const invalid = await deleteStudentFeeAction("bad-id");
      expect(invalid).toEqual({
        status: "error",
        message: "Invalid student fee.",
      });
      expect(dbTransaction).toHaveBeenCalledTimes(2);
    });
  });

  describe("school-scoped references", () => {
    it("checks fee structure categories and fee payments are school scoped", async () => {
      expect(getTableName(feeCategories)).toBe("fee_categories");
      expect(getTableName(feeStructures)).toBe("fee_structures");
      expect(getTableName(students)).toBe("students");
      expect(getTableName(feePayments)).toBe("fee_payments");

      const transaction = createTx([
        [structureRecord()],
        [studentRecord()],
        [],
      ]);
      mockTransaction(transaction);
      await assignStudentFeesAction(
        INITIAL_ACADEMIC_FORM_STATE,
        assignForm(),
      );

      expect(
        transaction.selects[0]?.joinConditions.flatMap((condition) =>
          paramsOf(condition),
        ),
      ).toContain(SCHOOL_ID);
      expect(
        transaction.selects[0]?.joinConditions.flatMap((condition) =>
          paramsOf(condition),
        ),
      ).not.toContain(OTHER_SCHOOL_ID);
    });
  });
});
