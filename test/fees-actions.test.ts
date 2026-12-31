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
    "Guest preview mode is read-only. Sign in as an Accounts user to manage fee categories and fee structures.",
}));
vi.mock("next/cache", () => ({
  revalidatePath,
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { PermissionDeniedError } from "@/lib/auth/permissions";
import {
  auditLogs,
  feeCategories,
  feeStructures,
} from "@/lib/db/schema";
import {
  createFeeCategoryAction,
  createFeeStructureAction,
  deleteFeeCategoryAction,
  deleteFeeStructureAction,
  updateFeeCategoryAction,
  updateFeeStructureAction,
} from "@/lib/fees/actions";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const CATEGORY_ID = "44444444-4444-4444-8444-444444444444";
const OTHER_CATEGORY_ID = "55555555-5555-4555-8555-555555555555";
const SESSION_ID = "66666666-6666-4666-8666-666666666666";
const OTHER_SESSION_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CLASS_ID = "77777777-7777-4777-8777-777777777777";
const STRUCTURE_ID = "88888888-8888-4888-8888-888888888888";
const STUDENT_FEE_ID = "99999999-9999-4999-8999-999999999999";
const CREATED_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  if (!condition) {
    return [];
  }

  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

type SelectRecord = { rows: unknown[]; conditions: unknown[] };
type WriteRecord = { table: unknown; values?: Record<string, unknown> };

function createTx(selectResults: unknown[][]) {
  const queue = [...selectResults];
  const selects: SelectRecord[] = [];
  const inserts: WriteRecord[] = [];
  const updates: Array<WriteRecord & { condition?: unknown }> = [];
  const deletes: Array<{ table: unknown; condition?: unknown }> = [];

  const select = vi.fn(() => {
    const record: SelectRecord = {
      rows: queue.shift() ?? [],
      conditions: [],
    };
    selects.push(record);
    const resolved = Promise.resolve(record.rows);
    const chain: Record<string, unknown> = {};
    chain.from = vi.fn(() => chain);
    chain.where = vi.fn((condition?: unknown) => {
      if (condition) {
        record.conditions.push(condition);
      }
      return chain;
    });
    chain.limit = vi.fn(() => resolved);
    chain.then = resolved.then.bind(resolved);

    return chain;
  });

  const insert = vi.fn((table: unknown) => ({
    values: vi.fn((values: Record<string, unknown>) => {
      inserts.push({ table, values });
      const rows = [{ id: CREATED_ID, ...values }];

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

function paramsOfSelect(record: SelectRecord | undefined): unknown[] {
  return (record?.conditions ?? []).flatMap((condition) => paramsOf(condition));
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

function formData(values: Record<string, string>) {
  const data = new FormData();

  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }

  return data;
}

function categoryForm(overrides: Record<string, string> = {}) {
  return formData({
    name: "Admission Fee",
    description: "One-time admission charge",
    isActive: "on",
    ...overrides,
  });
}

function structureForm(overrides: Record<string, string> = {}) {
  return formData({
    categoryId: CATEGORY_ID,
    academicSessionId: SESSION_ID,
    classId: CLASS_ID,
    name: "Grade 1 Monthly Tuition",
    amount: "1200",
    frequency: "monthly",
    dueDate: "2026-10-10",
    isActive: "on",
    ...overrides,
  });
}

function categoryRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: CATEGORY_ID,
    schoolId: SCHOOL_ID,
    name: "Admission Fee",
    description: "One-time admission charge",
    isActive: true,
    ...overrides,
  };
}

function structureRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: STRUCTURE_ID,
    schoolId: SCHOOL_ID,
    categoryId: CATEGORY_ID,
    academicSessionId: SESSION_ID,
    classId: CLASS_ID,
    name: "Grade 1 Monthly Tuition",
    amount: 1200,
    frequency: "monthly",
    dueDate: "2026-10-10",
    isActive: true,
    ...overrides,
  };
}

function mockTransaction(transaction: ReturnType<typeof createTx>) {
  (dbTransaction as unknown as Mock).mockImplementationOnce(
    async (callback: (transaction: unknown) => unknown) =>
      callback(transaction.tx),
  );
}

describe("fee setup actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireFeesManager.mockResolvedValue(actor());
  });

  describe("guest preview", () => {
    it("blocks category and structure mutations in guest preview mode", async () => {
      requireFeesManager.mockResolvedValue(null);

      await expect(
        createFeeCategoryAction(INITIAL_ACADEMIC_FORM_STATE, categoryForm()),
      ).resolves.toEqual({
        status: "error",
        message:
          "Guest preview mode is read-only. Sign in as an Accounts user to manage fee categories and fee structures.",
        fieldErrors: undefined,
      });
      await expect(deleteFeeStructureAction(STRUCTURE_ID)).resolves.toEqual({
        status: "error",
        message:
          "Guest preview mode is read-only. Sign in as an Accounts user to manage fee categories and fee structures.",
      });
      expect(dbTransaction).not.toHaveBeenCalled();
    });

    it("propagates permission denial for direct admin mutation attempts", async () => {
      requireFeesManager.mockRejectedValueOnce(
        new PermissionDeniedError("finance.manage"),
      );

      await expect(
        createFeeCategoryAction(INITIAL_ACADEMIC_FORM_STATE, categoryForm()),
      ).rejects.toBeInstanceOf(PermissionDeniedError);
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("createFeeCategoryAction", () => {
    it("creates a school-scoped category and writes an audit entry", async () => {
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const state = await createFeeCategoryAction(
        INITIAL_ACADEMIC_FORM_STATE,
        categoryForm({
          name: "  Admission Fee  ",
          description: "  One-time admission charge  ",
        }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Fee category created.",
      });
      expect(transaction.selects).toHaveLength(1);
      expect(paramsOfSelect(transaction.selects[0])).toEqual(
        expect.arrayContaining([SCHOOL_ID, "Admission Fee"]),
      );
      expect(paramsOfSelect(transaction.selects[0])).not.toContain(
        OTHER_SCHOOL_ID,
      );
      expect(
        transaction.inserts.find((record) => record.table === feeCategories)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        name: "Admission Fee",
        description: "One-time admission charge",
        isActive: true,
      });
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "fee_category.created",
        entityType: "fee_category",
        entityId: CREATED_ID,
        metadata: {
          name: "Admission Fee",
          description: "One-time admission charge",
          isActive: true,
        },
      });
      expect(revalidatePath).toHaveBeenCalledWith("/fees");
      expect(revalidatePath).toHaveBeenCalledWith("/accounts");
    });

    it("rejects duplicate category names in the active school", async () => {
      const transaction = createTx([[{ id: CATEGORY_ID }]]);
      mockTransaction(transaction);

      const state = await createFeeCategoryAction(
        INITIAL_ACADEMIC_FORM_STATE,
        categoryForm(),
      );

      expect(state.status).toBe("error");
      expect(state.message).toBe(
        "A fee category with this name already exists in the active school.",
      );
      expect(state.fieldErrors?.name).toContain("already used");
      expect(transaction.inserts).toHaveLength(0);
      expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("handles unique constraint races with a duplicate error", async () => {
      (dbTransaction as unknown as Mock).mockRejectedValueOnce({
        code: "23505",
      });

      const state = await createFeeCategoryAction(
        INITIAL_ACADEMIC_FORM_STATE,
        categoryForm(),
      );

      expect(state.status).toBe("error");
      expect(state.message).toBe(
        "A fee category with this name already exists in the active school.",
      );
    });

    it("validates category input before opening a transaction", async () => {
      const state = await createFeeCategoryAction(
        INITIAL_ACADEMIC_FORM_STATE,
        categoryForm({ name: "A" }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.name).toContain("at least 2 characters");
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("updateFeeCategoryAction", () => {
    it("updates a category with previous/current audit metadata", async () => {
      const transaction = createTx([
        [categoryRecord()],
        [],
      ]);
      mockTransaction(transaction);

      const state = await updateFeeCategoryAction(
        INITIAL_ACADEMIC_FORM_STATE,
        categoryForm({
          id: CATEGORY_ID,
          name: "Other Fee",
          description: "",
          isActive: "",
        }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Fee category updated.",
      });
      expect(paramsOfSelect(transaction.selects[0])).toEqual(
        expect.arrayContaining([CATEGORY_ID, SCHOOL_ID]),
      );
      expect(transaction.updates).toHaveLength(1);
      expect(transaction.updates[0]?.table).toBe(feeCategories);
      expect(transaction.updates[0]?.values).toMatchObject({
        name: "Other Fee",
        description: null,
        isActive: false,
      });
      expect(paramsOf(transaction.updates[0]?.condition)).toEqual(
        expect.arrayContaining([CATEGORY_ID, SCHOOL_ID]),
      );
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        action: "fee_category.updated",
        metadata: {
          previous: {
            name: "Admission Fee",
            description: "One-time admission charge",
            isActive: true,
          },
          current: {
            name: "Other Fee",
            description: null,
            isActive: false,
          },
        },
      });
    });

    it("rejects missing categories and invalid identifiers", async () => {
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const missing = await updateFeeCategoryAction(
        INITIAL_ACADEMIC_FORM_STATE,
        categoryForm({ id: CATEGORY_ID }),
      );
      expect(missing).toEqual({
        status: "error",
        message: "The fee category no longer exists.",
        fieldErrors: undefined,
      });

      const invalid = await updateFeeCategoryAction(
        INITIAL_ACADEMIC_FORM_STATE,
        categoryForm({ id: "bad-id" }),
      );
      expect(invalid.status).toBe("error");
      expect(invalid.message).toBe("The selected fee category is invalid.");
      expect(dbTransaction).toHaveBeenCalledTimes(1);
    });

    it("rejects duplicate category names while excluding the current record", async () => {
      const transaction = createTx([
        [categoryRecord()],
        [{ id: OTHER_CATEGORY_ID }],
      ]);
      mockTransaction(transaction);

      const state = await updateFeeCategoryAction(
        INITIAL_ACADEMIC_FORM_STATE,
        categoryForm({ id: CATEGORY_ID, name: "Other Fee" }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.name).toContain("already used");
      expect(paramsOfSelect(transaction.selects[1])).toEqual(
        expect.arrayContaining([SCHOOL_ID, "Other Fee", CATEGORY_ID]),
      );
      expect(transaction.updates).toHaveLength(0);
    });
  });

  describe("deleteFeeCategoryAction", () => {
    it("deletes an unused category and records an audit entry", async () => {
      const transaction = createTx([
        [categoryRecord()],
        [],
      ]);
      mockTransaction(transaction);

      const result = await deleteFeeCategoryAction(CATEGORY_ID);

      expect(result).toEqual({
        status: "success",
        message: 'Fee category "Admission Fee" was deleted.',
      });
      expect(transaction.deletes).toHaveLength(1);
      expect(transaction.deletes[0]?.table).toBe(feeCategories);
      expect(paramsOf(transaction.deletes[0]?.condition)).toEqual(
        expect.arrayContaining([CATEGORY_ID, SCHOOL_ID]),
      );
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        action: "fee_category.deleted",
        entityType: "fee_category",
        entityId: CATEGORY_ID,
      });
    });

    it("blocks deletion when fee structures reference the category", async () => {
      const transaction = createTx([
        [categoryRecord()],
        [{ id: STRUCTURE_ID }],
      ]);
      mockTransaction(transaction);

      const result = await deleteFeeCategoryAction(CATEGORY_ID);

      expect(result.status).toBe("error");
      expect(result.message).toContain("cannot be deleted");
      expect(paramsOfSelect(transaction.selects[1])).toEqual(
        expect.arrayContaining([SCHOOL_ID, CATEGORY_ID]),
      );
      expect(transaction.deletes).toHaveLength(0);
      expect(transaction.inserts).toHaveLength(0);
      expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("rejects missing categories and invalid identifiers", async () => {
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      await expect(deleteFeeCategoryAction(CATEGORY_ID)).resolves.toEqual({
        status: "error",
        message: "The fee category no longer exists.",
      });
      await expect(deleteFeeCategoryAction("bad-id")).resolves.toEqual({
        status: "error",
        message: "Invalid fee category.",
      });
    });
  });

  describe("createFeeStructureAction", () => {
    it("creates a school-scoped structure after validating references", async () => {
      const transaction = createTx([
        [{ id: CATEGORY_ID }],
        [{ id: SESSION_ID }],
        [{ id: CLASS_ID, academicSessionId: SESSION_ID }],
        [],
      ]);
      mockTransaction(transaction);

      const state = await createFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm({ name: "  Grade 1 Monthly Tuition  ", amount: "1200" }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Fee structure created.",
      });
      expect(transaction.selects).toHaveLength(4);
      for (const select of transaction.selects) {
        expect(paramsOfSelect(select)).toContain(SCHOOL_ID);
        expect(paramsOfSelect(select)).not.toContain(OTHER_SCHOOL_ID);
      }
      expect(paramsOfSelect(transaction.selects[0])).toEqual(
        expect.arrayContaining([CATEGORY_ID, SCHOOL_ID]),
      );
      expect(paramsOfSelect(transaction.selects[1])).toEqual(
        expect.arrayContaining([SESSION_ID, SCHOOL_ID]),
      );
      expect(paramsOfSelect(transaction.selects[2])).toEqual(
        expect.arrayContaining([CLASS_ID, SCHOOL_ID]),
      );
      expect(paramsOfSelect(transaction.selects[3])).toEqual(
        expect.arrayContaining([
          SCHOOL_ID,
          SESSION_ID,
          CATEGORY_ID,
          CLASS_ID,
          "Grade 1 Monthly Tuition",
        ]),
      );
      expect(
        transaction.inserts.find((record) => record.table === feeStructures)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        categoryId: CATEGORY_ID,
        academicSessionId: SESSION_ID,
        classId: CLASS_ID,
        name: "Grade 1 Monthly Tuition",
        amount: 1200,
        frequency: "monthly",
        dueDate: "2026-10-10",
        isActive: true,
      });
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        action: "fee_structure.created",
        entityType: "fee_structure",
        entityId: CREATED_ID,
      });
      expect(revalidatePath).toHaveBeenCalledWith("/fees");
    });

    it("creates a school-wide structure with no class or due date", async () => {
      const transaction = createTx([
        [{ id: CATEGORY_ID }],
        [{ id: SESSION_ID }],
        [],
      ]);
      mockTransaction(transaction);

      const state = await createFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm({ classId: "", dueDate: "", frequency: "one_time" }),
      );

      expect(state.status).toBe("success");
      expect(transaction.selects).toHaveLength(3);
      expect(paramsOfSelect(transaction.selects[2])).not.toContain(CLASS_ID);
      expect(paramsOfSelect(transaction.selects[2])).toEqual(
        expect.arrayContaining([
          SCHOOL_ID,
          SESSION_ID,
          CATEGORY_ID,
          "Grade 1 Monthly Tuition",
        ]),
      );
      expect(
        transaction.inserts.find((record) => record.table === feeStructures)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        classId: null,
        dueDate: null,
        frequency: "one_time",
      });
    });

    it("rejects cross-school or missing reference records", async () => {
      const missingCategory = createTx([[]]);
      mockTransaction(missingCategory);
      const categoryState = await createFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm(),
      );
      expect(categoryState.status).toBe("error");
      expect(categoryState.fieldErrors?.categoryId).toContain(
        "no longer exists",
      );
      expect(missingCategory.selects).toHaveLength(1);
      expect(missingCategory.inserts).toHaveLength(0);

      const missingSession = createTx([[{ id: CATEGORY_ID }], []]);
      mockTransaction(missingSession);
      const sessionState = await createFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm(),
      );
      expect(sessionState.status).toBe("error");
      expect(sessionState.fieldErrors?.academicSessionId).toContain(
        "no longer exists",
      );

      const missingClass = createTx([
        [{ id: CATEGORY_ID }],
        [{ id: SESSION_ID }],
        [],
      ]);
      mockTransaction(missingClass);
      const classState = await createFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm(),
      );
      expect(classState.status).toBe("error");
      expect(classState.fieldErrors?.classId).toContain("no longer exists");
    });

    it("rejects a class that belongs to a different academic session", async () => {
      const transaction = createTx([
        [{ id: CATEGORY_ID }],
        [{ id: SESSION_ID }],
        [{ id: CLASS_ID, academicSessionId: OTHER_SESSION_ID }],
      ]);
      mockTransaction(transaction);

      const state = await createFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm(),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.classId).toContain(
        "belongs to the selected academic session",
      );
      expect(transaction.selects).toHaveLength(3);
      expect(transaction.inserts).toHaveLength(0);
    });

    it("rejects duplicate structures for the same category, session, class, and name", async () => {
      const transaction = createTx([
        [{ id: CATEGORY_ID }],
        [{ id: SESSION_ID }],
        [{ id: CLASS_ID, academicSessionId: SESSION_ID }],
        [{ id: STRUCTURE_ID }],
      ]);
      mockTransaction(transaction);

      const state = await createFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm(),
      );

      expect(state.status).toBe("error");
      expect(state.message).toContain("already exists");
      expect(state.fieldErrors?.name).toContain("already used");
      expect(transaction.inserts).toHaveLength(0);
    });

    it("handles unique constraint races with a duplicate structure error", async () => {
      (dbTransaction as unknown as Mock).mockRejectedValueOnce({
        code: "23505",
      });

      const state = await createFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm(),
      );

      expect(state.status).toBe("error");
      expect(state.message).toContain("already exists");
    });

    it("validates structure input before opening a transaction", async () => {
      const invalidAmount = await createFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm({ amount: "0" }),
      );
      expect(invalidAmount.fieldErrors?.amount).toContain(
        "greater than zero",
      );

      const invalidFrequency = await createFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm({ frequency: "weekly" }),
      );
      expect(invalidFrequency.fieldErrors?.frequency).toContain(
        "valid fee frequency",
      );

      const nonNumericAmount = await createFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm({ amount: "abc" }),
      );
      expect(nonNumericAmount.fieldErrors?.amount).toContain(
        "must be a number",
      );
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("updateFeeStructureAction", () => {
    it("updates a structure with previous/current audit metadata", async () => {
      const transaction = createTx([
        [structureRecord()],
        [{ id: CATEGORY_ID }],
        [{ id: SESSION_ID }],
        [],
      ]);
      mockTransaction(transaction);

      const state = await updateFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm({
          id: STRUCTURE_ID,
          classId: "",
          name: "School-wide Monthly Tuition",
          amount: "1500",
          frequency: "quarterly",
          dueDate: "",
          isActive: "",
        }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Fee structure updated.",
      });
      expect(paramsOfSelect(transaction.selects[0])).toEqual(
        expect.arrayContaining([STRUCTURE_ID, SCHOOL_ID]),
      );
      expect(transaction.selects).toHaveLength(4);
      expect(paramsOfSelect(transaction.selects[3])).not.toContain(CLASS_ID);
      expect(paramsOfSelect(transaction.selects[3])).toEqual(
        expect.arrayContaining([
          SCHOOL_ID,
          SESSION_ID,
          CATEGORY_ID,
          "School-wide Monthly Tuition",
          STRUCTURE_ID,
        ]),
      );
      expect(transaction.updates).toHaveLength(1);
      expect(transaction.updates[0]?.table).toBe(feeStructures);
      expect(transaction.updates[0]?.values).toMatchObject({
        classId: null,
        name: "School-wide Monthly Tuition",
        amount: 1500,
        frequency: "quarterly",
        dueDate: null,
        isActive: false,
      });
      expect(paramsOf(transaction.updates[0]?.condition)).toEqual(
        expect.arrayContaining([STRUCTURE_ID, SCHOOL_ID]),
      );
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        action: "fee_structure.updated",
        metadata: {
          previous: {
            classId: CLASS_ID,
            name: "Grade 1 Monthly Tuition",
            amount: 1200,
            frequency: "monthly",
          },
          current: {
            classId: null,
            name: "School-wide Monthly Tuition",
            amount: 1500,
            frequency: "quarterly",
          },
        },
      });
    });

    it("rejects missing structures and invalid identifiers", async () => {
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const missing = await updateFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm({ id: STRUCTURE_ID }),
      );
      expect(missing).toEqual({
        status: "error",
        message: "The fee structure no longer exists.",
        fieldErrors: undefined,
      });

      const invalid = await updateFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm({ id: "bad-id" }),
      );
      expect(invalid.message).toBe("The selected fee structure is invalid.");
    });

    it("rejects duplicate structures while excluding the current record", async () => {
      const transaction = createTx([
        [structureRecord()],
        [{ id: CATEGORY_ID }],
        [{ id: SESSION_ID }],
        [{ id: CLASS_ID, academicSessionId: SESSION_ID }],
        [{ id: OTHER_CATEGORY_ID }],
      ]);
      mockTransaction(transaction);

      const state = await updateFeeStructureAction(
        INITIAL_ACADEMIC_FORM_STATE,
        structureForm({ id: STRUCTURE_ID }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.name).toContain("already used");
      expect(transaction.updates).toHaveLength(0);
    });
  });

  describe("deleteFeeStructureAction", () => {
    it("deletes an unassigned structure and records an audit entry", async () => {
      const transaction = createTx([
        [structureRecord()],
        [],
      ]);
      mockTransaction(transaction);

      const result = await deleteFeeStructureAction(STRUCTURE_ID);

      expect(result).toEqual({
        status: "success",
        message: 'Fee structure "Grade 1 Monthly Tuition" was deleted.',
      });
      expect(transaction.selects).toHaveLength(2);
      expect(transaction.selects[1]?.rows).toEqual([]);
      expect(paramsOfSelect(transaction.selects[1])).toEqual(
        expect.arrayContaining([SCHOOL_ID, STRUCTURE_ID]),
      );
      expect(transaction.deletes).toHaveLength(1);
      expect(transaction.deletes[0]?.table).toBe(feeStructures);
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        action: "fee_structure.deleted",
        entityType: "fee_structure",
        entityId: STRUCTURE_ID,
      });
    });

    it("blocks deletion when student fees reference the structure", async () => {
      const transaction = createTx([
        [structureRecord()],
        [{ id: STUDENT_FEE_ID }],
      ]);
      mockTransaction(transaction);

      const result = await deleteFeeStructureAction(STRUCTURE_ID);

      expect(result.status).toBe("error");
      expect(result.message).toContain("assigned student fees");
      expect(transaction.selects[1]?.rows).toEqual([
        { id: STUDENT_FEE_ID },
      ]);
      expect(transaction.deletes).toHaveLength(0);
      expect(transaction.inserts).toHaveLength(0);
      expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("rejects missing structures and invalid identifiers", async () => {
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      await expect(deleteFeeStructureAction(STRUCTURE_ID)).resolves.toEqual({
        status: "error",
        message: "The fee structure no longer exists.",
      });
      await expect(deleteFeeStructureAction("bad-id")).resolves.toEqual({
        status: "error",
        message: "Invalid fee structure.",
      });
    });
  });
});
