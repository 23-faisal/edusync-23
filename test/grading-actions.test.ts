import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const dbTransaction = vi.hoisted(() => vi.fn());
const requireGradingManager = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { transaction: dbTransaction },
}));
vi.mock("@/lib/grading/access", () => ({
  requireGradingManager,
  GRADING_GUEST_READ_ONLY_MESSAGE:
    "Guest preview mode is read-only. Sign in as an administrator to change grading scales.",
}));
vi.mock("next/cache", () => ({
  revalidatePath,
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { PermissionDeniedError } from "@/lib/auth/permissions";
import { auditLogs, gradeBands, gradingScales } from "@/lib/db/schema";
import {
  activateGradingScaleAction,
  createGradeBandAction,
  createGradingScaleAction,
  deleteGradeBandAction,
  deleteGradingScaleAction,
  updateGradeBandAction,
  updateGradingScaleAction,
} from "@/lib/grading/actions";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const SCALE_ID = "44444444-4444-4444-8444-444444444444";
const OTHER_SCALE_ID = "55555555-5555-4555-8555-555555555555";
const BAND_ID = "66666666-6666-4666-8666-666666666666";
const OTHER_BAND_ID = "77777777-7777-4777-8777-777777777777";
const CREATED_ID = "88888888-8888-4888-8888-888888888888";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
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

function actor(schoolId = SCHOOL_ID, role: "admin" | "super_admin" = "admin") {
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

function scaleForm(overrides: Record<string, string> = {}) {
  return formData({
    name: "Percentage Grading Scale",
    isActive: "on",
    ...overrides,
  });
}

function bandForm(overrides: Record<string, string> = {}) {
  return formData({
    gradingScaleId: SCALE_ID,
    grade: "A+",
    minPercentage: "80",
    maxPercentage: "100",
    gradePoint: "4",
    ...overrides,
  });
}

function scaleRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: SCALE_ID,
    schoolId: SCHOOL_ID,
    name: "Percentage Grading Scale",
    isActive: true,
    ...overrides,
  };
}

function bandRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: BAND_ID,
    schoolId: SCHOOL_ID,
    gradingScaleId: SCALE_ID,
    grade: "A+",
    minPercentage: 80,
    maxPercentage: 100,
    gradePoint: 4,
    ...overrides,
  };
}

function mockTransaction(transaction: ReturnType<typeof createTx>) {
  (dbTransaction as unknown as Mock).mockImplementationOnce(
    async (callback: (transaction: unknown) => unknown) =>
      callback(transaction.tx),
  );
}

describe("grading actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createGradingScaleAction", () => {
    it("creates an active scale, deactivates other scales, and logs an audit entry", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const state = await createGradingScaleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scaleForm({ name: "  Percentage Grading Scale  " }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Grading scale created.",
      });
      expect(transaction.selects).toHaveLength(1);
      expect(paramsOfSelect(transaction.selects[0])).toEqual(
        expect.arrayContaining([SCHOOL_ID, "Percentage Grading Scale"]),
      );
      expect(paramsOfSelect(transaction.selects[0])).not.toContain(
        OTHER_SCHOOL_ID,
      );
      expect(transaction.updates).toHaveLength(1);
      expect(transaction.updates[0]?.table).toBe(gradingScales);
      expect(transaction.updates[0]?.values).toMatchObject({
        isActive: false,
      });
      expect(paramsOf(transaction.updates[0]?.condition)).toEqual(
        expect.arrayContaining([SCHOOL_ID]),
      );
      expect(
        transaction.inserts.find((record) => record.table === gradingScales)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        name: "Percentage Grading Scale",
        isActive: true,
      });
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "grading_scale.created",
        entityType: "grading_scale",
        entityId: CREATED_ID,
        metadata: {
          name: "Percentage Grading Scale",
          isActive: true,
        },
      });
      expect(revalidatePath).toHaveBeenCalledWith("/academic/grading");
      expect(revalidatePath).toHaveBeenCalledWith("/lists/result");
    });

    it("creates an inactive scale without deactivating others", async () => {
      requireGradingManager.mockResolvedValueOnce(
        actor(SCHOOL_ID, "super_admin"),
      );
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      await createGradingScaleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        formData({ name: "Draft Scale" }),
      );

      expect(transaction.updates).toHaveLength(0);
      expect(
        transaction.inserts.find((record) => record.table === gradingScales)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        name: "Draft Scale",
        isActive: false,
      });
    });

    it("rejects duplicate names in the same school", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[{ id: OTHER_SCALE_ID }]]);
      mockTransaction(transaction);

      const state = await createGradingScaleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scaleForm(),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.name).toContain("already used");
      expect(transaction.inserts).toHaveLength(0);
      expect(transaction.updates).toHaveLength(0);
      expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("maps unique violations to a duplicate-name error", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      (dbTransaction as unknown as Mock).mockRejectedValueOnce(
        Object.assign(new Error("duplicate"), { code: "23505" }),
      );

      const state = await createGradingScaleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scaleForm(),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.name).toContain("already used");
    });

    it("validates input before opening a transaction", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());

      const state = await createGradingScaleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scaleForm({ name: "A" }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.name).toBe(
        "Grading scale name must be at least 2 characters.",
      );
      expect(dbTransaction).not.toHaveBeenCalled();
    });

    it("returns the guest read-only message without opening a transaction", async () => {
      requireGradingManager.mockResolvedValueOnce(null);

      const state = await createGradingScaleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scaleForm(),
      );

      expect(state.status).toBe("error");
      expect(state.message).toContain("Guest preview mode is read-only");
      expect(dbTransaction).not.toHaveBeenCalled();
    });

    it("propagates permission errors for unauthorized roles", async () => {
      requireGradingManager.mockRejectedValueOnce(
        new PermissionDeniedError("grading.manage"),
      );

      await expect(
        createGradingScaleAction(INITIAL_ACADEMIC_FORM_STATE, scaleForm()),
      ).rejects.toBeInstanceOf(PermissionDeniedError);
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("updateGradingScaleAction", () => {
    it("updates an active-school scale and audits previous and current values", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[scaleRecord({ isActive: false })], []]);
      mockTransaction(transaction);

      const state = await updateGradingScaleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scaleForm({
          id: SCALE_ID,
          name: "Updated Percentage Scale",
          isActive: "on",
        }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Grading scale updated.",
      });
      expect(transaction.updates).toHaveLength(2);
      expect(transaction.updates[0]?.values).toMatchObject({
        isActive: false,
      });
      expect(paramsOf(transaction.updates[0]?.condition)).toEqual(
        expect.arrayContaining([SCHOOL_ID, SCALE_ID]),
      );
      expect(transaction.updates[1]?.table).toBe(gradingScales);
      expect(transaction.updates[1]?.values).toMatchObject({
        name: "Updated Percentage Scale",
        isActive: true,
      });
      expect(paramsOf(transaction.updates[1]?.condition)).toEqual(
        expect.arrayContaining([SCALE_ID, SCHOOL_ID]),
      );
      expect(paramsOfSelect(transaction.selects[1])).toEqual(
        expect.arrayContaining([
          SCHOOL_ID,
          "Updated Percentage Scale",
          SCALE_ID,
        ]),
      );
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "grading_scale.updated",
        entityType: "grading_scale",
        entityId: SCALE_ID,
        metadata: {
          previous: {
            name: "Percentage Grading Scale",
            isActive: false,
          },
          current: {
            name: "Updated Percentage Scale",
            isActive: true,
          },
        },
      });
      expect(revalidatePath).toHaveBeenCalledWith("/academic/grading");
    });

    it("rejects duplicate names during updates", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[scaleRecord()], [{ id: OTHER_SCALE_ID }]]);
      mockTransaction(transaction);

      const state = await updateGradingScaleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scaleForm({ id: SCALE_ID, name: "Existing Scale" }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.name).toContain("already used");
      expect(transaction.updates).toHaveLength(0);
    });

    it("does not update scales owned by another school", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const state = await updateGradingScaleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scaleForm({ id: SCALE_ID }),
      );

      expect(state.status).toBe("error");
      expect(state.message).toBe("The grading scale no longer exists.");
      expect(paramsOfSelect(transaction.selects[0])).toEqual(
        expect.arrayContaining([SCALE_ID, SCHOOL_ID]),
      );
      expect(transaction.updates).toHaveLength(0);
    });

    it("rejects invalid scale ids before opening a transaction", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());

      const state = await updateGradingScaleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scaleForm({ id: "invalid-id" }),
      );

      expect(state.status).toBe("error");
      expect(state.message).toBe("The selected grading scale is invalid.");
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("activateGradingScaleAction", () => {
    it("activates an inactive scale, deactivates others, and audits", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [
          {
            id: SCALE_ID,
            name: "GPA Scale",
            isActive: false,
          },
        ],
      ]);
      mockTransaction(transaction);

      const result = await activateGradingScaleAction(SCALE_ID);

      expect(result).toEqual({
        status: "success",
        message: 'Grading scale "GPA Scale" is now active.',
      });
      expect(transaction.updates).toHaveLength(2);
      expect(transaction.updates[0]?.values).toMatchObject({
        isActive: false,
      });
      expect(paramsOf(transaction.updates[0]?.condition)).toEqual(
        expect.arrayContaining([SCHOOL_ID, SCALE_ID]),
      );
      expect(transaction.updates[1]?.values).toMatchObject({
        isActive: true,
      });
      expect(paramsOf(transaction.updates[1]?.condition)).toEqual(
        expect.arrayContaining([SCALE_ID, SCHOOL_ID]),
      );
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "grading_scale.activated",
        entityType: "grading_scale",
        entityId: SCALE_ID,
        metadata: { name: "GPA Scale" },
      });
      expect(revalidatePath).toHaveBeenCalledWith("/academic/grading");
    });

    it("does not write when the scale is already active", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[scaleRecord()]]);
      mockTransaction(transaction);

      const result = await activateGradingScaleAction(SCALE_ID);

      expect(result).toEqual({
        status: "success",
        message: 'Grading scale "Percentage Grading Scale" is already active.',
      });
      expect(transaction.updates).toHaveLength(0);
      expect(transaction.inserts).toHaveLength(0);
    });

    it("rejects invalid ids, missing scales, and guest preview", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());

      await expect(activateGradingScaleAction("bad-id")).resolves.toEqual({
        status: "error",
        message: "Invalid grading scale.",
      });
      expect(dbTransaction).not.toHaveBeenCalled();

      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      await expect(activateGradingScaleAction(SCALE_ID)).resolves.toEqual({
        status: "error",
        message: "The grading scale no longer exists.",
      });

      requireGradingManager.mockResolvedValueOnce(null);

      const guestResult = await activateGradingScaleAction(SCALE_ID);
      expect(guestResult.status).toBe("error");
      expect(guestResult.message).toContain("Guest preview mode is read-only");
    });
  });

  describe("deleteGradingScaleAction", () => {
    it("deletes an active-school scale and logs an audit entry", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[scaleRecord()]]);
      mockTransaction(transaction);

      const result = await deleteGradingScaleAction(SCALE_ID);

      expect(result).toEqual({
        status: "success",
        message: 'Grading scale "Percentage Grading Scale" was deleted.',
      });
      expect(transaction.deletes).toHaveLength(1);
      expect(transaction.deletes[0]?.table).toBe(gradingScales);
      expect(paramsOf(transaction.deletes[0]?.condition)).toEqual(
        expect.arrayContaining([SCALE_ID, SCHOOL_ID]),
      );
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "grading_scale.deleted",
        entityType: "grading_scale",
        entityId: SCALE_ID,
        metadata: {
          name: "Percentage Grading Scale",
          isActive: true,
        },
      });
      expect(revalidatePath).toHaveBeenCalledWith("/academic/grading");
    });

    it("does not delete scales from another school", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const result = await deleteGradingScaleAction(SCALE_ID);

      expect(result.status).toBe("error");
      expect(result.message).toBe("The grading scale no longer exists.");
      expect(transaction.deletes).toHaveLength(0);
    });
  });

  describe("createGradeBandAction", () => {
    it("creates a grade band in an active-school scale and logs an audit entry", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[{ id: SCALE_ID }], [], []]);
      mockTransaction(transaction);

      const state = await createGradeBandAction(
        INITIAL_ACADEMIC_FORM_STATE,
        bandForm({ grade: "  A+  " }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Grade band created.",
      });
      expect(transaction.selects).toHaveLength(3);
      for (const select of transaction.selects) {
        expect(paramsOfSelect(select)).toContain(SCHOOL_ID);
        expect(paramsOfSelect(select)).not.toContain(OTHER_SCHOOL_ID);
      }
      expect(paramsOfSelect(transaction.selects[0])).toEqual(
        expect.arrayContaining([SCALE_ID, SCHOOL_ID]),
      );
      expect(paramsOfSelect(transaction.selects[1])).toEqual(
        expect.arrayContaining([SCHOOL_ID, SCALE_ID, "A+"]),
      );
      expect(paramsOfSelect(transaction.selects[2])).toEqual(
        expect.arrayContaining([SCHOOL_ID, SCALE_ID, 80, 100]),
      );
      expect(
        transaction.inserts.find((record) => record.table === gradeBands)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        gradingScaleId: SCALE_ID,
        grade: "A+",
        minPercentage: 80,
        maxPercentage: 100,
        gradePoint: 4,
      });
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "grade_band.created",
        entityType: "grade_band",
        entityId: CREATED_ID,
        metadata: {
          gradingScaleId: SCALE_ID,
          grade: "A+",
          minPercentage: 80,
          maxPercentage: 100,
          gradePoint: 4,
        },
      });
      expect(revalidatePath).toHaveBeenCalledWith("/academic/grading");
    });

    it("omits an optional grade point when blank", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[{ id: SCALE_ID }], [], []]);
      mockTransaction(transaction);

      await createGradeBandAction(
        INITIAL_ACADEMIC_FORM_STATE,
        bandForm({ grade: "B", minPercentage: "60", maxPercentage: "69.99", gradePoint: "" }),
      );

      expect(
        transaction.inserts.find((record) => record.table === gradeBands)
          ?.values,
      ).toMatchObject({
        grade: "B",
        minPercentage: 60,
        maxPercentage: 69.99,
        gradePoint: null,
      });
    });

    it("rejects scales outside the active school", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const state = await createGradeBandAction(
        INITIAL_ACADEMIC_FORM_STATE,
        bandForm(),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.gradingScaleId).toContain(
        "no longer exists",
      );
      expect(transaction.inserts).toHaveLength(0);
    });

    it("rejects duplicate grade labels within a scale", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [{ id: SCALE_ID }],
        [{ id: OTHER_BAND_ID }],
      ]);
      mockTransaction(transaction);

      const state = await createGradeBandAction(
        INITIAL_ACADEMIC_FORM_STATE,
        bandForm(),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.grade).toContain("already used");
      expect(transaction.inserts).toHaveLength(0);
    });

    it("rejects overlapping percentage ranges within a scale", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [{ id: SCALE_ID }],
        [],
        [{ id: OTHER_BAND_ID }],
      ]);
      mockTransaction(transaction);

      const state = await createGradeBandAction(
        INITIAL_ACADEMIC_FORM_STATE,
        bandForm({ grade: "A", minPercentage: "75", maxPercentage: "85" }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.minPercentage).toContain("overlaps");
      expect(transaction.inserts).toHaveLength(0);
    });

    it("maps unique violations to a duplicate grade error", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      (dbTransaction as unknown as Mock).mockRejectedValueOnce(
        Object.assign(new Error("duplicate"), { code: "23505" }),
      );

      const state = await createGradeBandAction(
        INITIAL_ACADEMIC_FORM_STATE,
        bandForm(),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.grade).toContain("already used");
    });

    it("validates percentage ordering before opening a transaction", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());

      const state = await createGradeBandAction(
        INITIAL_ACADEMIC_FORM_STATE,
        bandForm({ minPercentage: "80", maxPercentage: "70" }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.maxPercentage).toBe(
        "Maximum percentage cannot be less than minimum percentage.",
      );
      expect(dbTransaction).not.toHaveBeenCalled();
    });

    it("propagates permission errors for unauthorized roles", async () => {
      requireGradingManager.mockRejectedValueOnce(
        new PermissionDeniedError("grading.manage"),
      );

      await expect(
        createGradeBandAction(INITIAL_ACADEMIC_FORM_STATE, bandForm()),
      ).rejects.toBeInstanceOf(PermissionDeniedError);
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("updateGradeBandAction", () => {
    it("updates an active-school band, excluding itself from conflict checks, and audits", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [bandRecord()],
        [{ id: SCALE_ID }],
        [],
        [],
      ]);
      mockTransaction(transaction);

      const state = await updateGradeBandAction(
        INITIAL_ACADEMIC_FORM_STATE,
        bandForm({
          id: BAND_ID,
          grade: "A+",
          minPercentage: "85",
          maxPercentage: "100",
          gradePoint: "4.0",
        }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Grade band updated.",
      });
      expect(transaction.updates).toHaveLength(1);
      expect(transaction.updates[0]?.table).toBe(gradeBands);
      expect(transaction.updates[0]?.values).toMatchObject({
        gradingScaleId: SCALE_ID,
        grade: "A+",
        minPercentage: 85,
        maxPercentage: 100,
        gradePoint: 4,
      });
      expect(paramsOf(transaction.updates[0]?.condition)).toEqual(
        expect.arrayContaining([BAND_ID, SCHOOL_ID]),
      );
      expect(paramsOfSelect(transaction.selects[2])).toEqual(
        expect.arrayContaining([SCHOOL_ID, SCALE_ID, "A+", BAND_ID]),
      );
      expect(paramsOfSelect(transaction.selects[3])).toEqual(
        expect.arrayContaining([SCHOOL_ID, SCALE_ID, 85, 100, BAND_ID]),
      );
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "grade_band.updated",
        entityType: "grade_band",
        entityId: BAND_ID,
        metadata: {
          previous: {
            gradingScaleId: SCALE_ID,
            grade: "A+",
            minPercentage: 80,
            maxPercentage: 100,
            gradePoint: 4,
          },
          current: {
            gradingScaleId: SCALE_ID,
            grade: "A+",
            minPercentage: 85,
            maxPercentage: 100,
            gradePoint: 4,
          },
        },
      });
      expect(revalidatePath).toHaveBeenCalledWith("/academic/grading");
    });

    it("rejects duplicate grade labels during updates", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [bandRecord()],
        [{ id: SCALE_ID }],
        [{ id: OTHER_BAND_ID }],
      ]);
      mockTransaction(transaction);

      const state = await updateGradeBandAction(
        INITIAL_ACADEMIC_FORM_STATE,
        bandForm({ id: BAND_ID, grade: "A" }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.grade).toContain("already used");
      expect(transaction.updates).toHaveLength(0);
    });

    it("rejects overlapping percentage ranges during updates", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [bandRecord()],
        [{ id: SCALE_ID }],
        [],
        [{ id: OTHER_BAND_ID }],
      ]);
      mockTransaction(transaction);

      const state = await updateGradeBandAction(
        INITIAL_ACADEMIC_FORM_STATE,
        bandForm({ id: BAND_ID, minPercentage: "75", maxPercentage: "85" }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.minPercentage).toContain("overlaps");
      expect(transaction.updates).toHaveLength(0);
    });

    it("does not update bands from another school or invalid ids", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const state = await updateGradeBandAction(
        INITIAL_ACADEMIC_FORM_STATE,
        bandForm({ id: BAND_ID }),
      );

      expect(state.status).toBe("error");
      expect(state.message).toBe("The grade band no longer exists.");
      expect(paramsOfSelect(transaction.selects[0])).toEqual(
        expect.arrayContaining([BAND_ID, SCHOOL_ID]),
      );
      expect(transaction.updates).toHaveLength(0);

      requireGradingManager.mockResolvedValueOnce(actor());

      const invalidState = await updateGradeBandAction(
        INITIAL_ACADEMIC_FORM_STATE,
        bandForm({ id: "invalid" }),
      );
      expect(invalidState.status).toBe("error");
      expect(invalidState.message).toBe("The selected grade band is invalid.");
      expect(dbTransaction).toHaveBeenCalledTimes(1);
    });
  });

  describe("deleteGradeBandAction", () => {
    it("deletes an active-school band and logs an audit entry", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[bandRecord()]]);
      mockTransaction(transaction);

      const result = await deleteGradeBandAction(BAND_ID);

      expect(result).toEqual({
        status: "success",
        message: 'Grade band "A+" was deleted.',
      });
      expect(transaction.deletes).toHaveLength(1);
      expect(transaction.deletes[0]?.table).toBe(gradeBands);
      expect(paramsOf(transaction.deletes[0]?.condition)).toEqual(
        expect.arrayContaining([BAND_ID, SCHOOL_ID]),
      );
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "grade_band.deleted",
        entityType: "grade_band",
        entityId: BAND_ID,
        metadata: {
          gradingScaleId: SCALE_ID,
          grade: "A+",
          minPercentage: 80,
          maxPercentage: 100,
        },
      });
      expect(revalidatePath).toHaveBeenCalledWith("/academic/grading");
    });

    it("does not delete bands from another school and rejects invalid ids", async () => {
      requireGradingManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const result = await deleteGradeBandAction(BAND_ID);

      expect(result.status).toBe("error");
      expect(result.message).toBe("The grade band no longer exists.");
      expect(transaction.deletes).toHaveLength(0);

      requireGradingManager.mockResolvedValueOnce(actor());

      await expect(deleteGradeBandAction("bad-id")).resolves.toEqual({
        status: "error",
        message: "Invalid grade band.",
      });
    });

    it("returns the guest read-only message", async () => {
      requireGradingManager.mockResolvedValueOnce(null);

      const result = await deleteGradeBandAction(BAND_ID);

      expect(result.status).toBe("error");
      expect(result.message).toContain("Guest preview mode is read-only");
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });
});
