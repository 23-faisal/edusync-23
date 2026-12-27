import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const requireParentManager = vi.hoisted(() => vi.fn());
const dbTransaction = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/lib/parents/access", () => ({
  requireParentManager,
  PARENT_GUEST_READ_ONLY_MESSAGE:
    "Guest preview mode is read-only. Sign in as an administrator to change parent records.",
}));

vi.mock("@/lib/db", () => ({
  db: { transaction: dbTransaction },
}));

vi.mock("next/cache", () => ({
  revalidatePath,
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { auditLogs, studentParents } from "@/lib/db/schema";
import {
  linkParentStudentAction,
  unlinkParentStudentAction,
} from "@/lib/parents/actions";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ADMIN_ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const PARENT_ID = "44444444-4444-4444-8444-444444444444";
const OTHER_PARENT_ID = "55555555-5555-4555-8555-555555555555";
const STUDENT_ID = "66666666-6666-4666-8666-666666666666";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

function actorContext() {
  return {
    id: ADMIN_ACTOR_ID,
    role: "admin" as const,
    schoolId: SCHOOL_ID,
    scope: { schoolId: SCHOOL_ID, isSuperAdmin: false },
    school: {
      id: SCHOOL_ID,
      code: "EDUSYNC23",
      name: "EduSync 23 Demo School",
    },
  };
}

type InsertRecord = { table: unknown; values: Record<string, unknown> };

function createTx(selectResults: unknown[][]) {
  const queue = [...selectResults];
  const selectConditionSets: unknown[][] = [];
  const inserts: InsertRecord[] = [];
  const deleteConditions: unknown[] = [];

  function makeSelectChain(rows: unknown[]) {
    const conditions: unknown[] = [];
    selectConditionSets.push(conditions);
    const chain: Record<string, unknown> = {};

    chain.innerJoin = vi.fn((_table: unknown, condition?: unknown) => {
      if (condition) {
        conditions.push(condition);
      }
      return chain;
    });
    chain.leftJoin = vi.fn((_table: unknown, condition?: unknown) => {
      if (condition) {
        conditions.push(condition);
      }
      return chain;
    });
    chain.where = vi.fn((condition?: unknown) => {
      if (condition) {
        conditions.push(condition);
      }
      return chain;
    });
    chain.orderBy = vi.fn(() => Promise.resolve(rows));
    chain.limit = vi.fn(() => Promise.resolve(rows));

    return chain;
  }

  const select = vi.fn(() => ({
    from: vi.fn(() => makeSelectChain(queue.shift() ?? [])),
  }));

  const insert = vi.fn((table: unknown) => ({
    values: vi.fn((values: Record<string, unknown>) => {
      inserts.push({ table, values });
      return Promise.resolve([{ id: `inserted-${inserts.length}`, ...values }]);
    }),
  }));

  const deleteRows = vi.fn((table: unknown) => ({
    where: vi.fn((condition: unknown) => {
      deleteConditions.push(condition);
      return Promise.resolve({ table, rowCount: 1 });
    }),
  }));

  return {
    tx: { select, insert, delete: deleteRows },
    selectConditionSets,
    inserts,
    deleteConditions,
  };
}

function linkForm(overrides: Record<string, string> = {}) {
  const data = new FormData();
  const values: Record<string, string> = {
    parentId: PARENT_ID,
    studentId: STUDENT_ID,
    relationship: "mother",
    isPrimary: "true",
    ...overrides,
  };

  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }

  return data;
}

const parentRow = { id: PARENT_ID, name: "Amina Khan" };
const studentRow = {
  id: STUDENT_ID,
  name: "Sara Khan",
  admissionNumber: "ADM-2026-0001",
};

describe("parent-student link actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireParentManager.mockResolvedValue(actorContext());
  });

  it("blocks guest and unauthorized callers", async () => {
    requireParentManager.mockResolvedValueOnce(null);
    requireParentManager.mockResolvedValueOnce(null);

    await expect(
      linkParentStudentAction(INITIAL_ACADEMIC_FORM_STATE, linkForm()),
    ).resolves.toEqual({
      status: "error",
      message:
        "Guest preview mode is read-only. Sign in as an administrator to change parent records.",
    });
    await expect(
      unlinkParentStudentAction(PARENT_ID, STUDENT_ID),
    ).resolves.toEqual({
      status: "error",
      message:
        "Guest preview mode is read-only. Sign in as an administrator to change parent records.",
    });
    expect(dbTransaction).not.toHaveBeenCalled();

    requireParentManager.mockRejectedValueOnce(new Error("denied"));
    await expect(
      linkParentStudentAction(INITIAL_ACADEMIC_FORM_STATE, linkForm()),
    ).rejects.toThrow("denied");
  });

  it("validates link and unlink input before touching the database", async () => {
    const invalidLink = await linkParentStudentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      linkForm({
        parentId: "not-a-parent",
        studentId: "not-a-student",
        relationship: "cousin",
      }),
    );

    expect(invalidLink.status).toBe("error");
    expect(invalidLink.fieldErrors?.parentId).toBeTruthy();
    expect(invalidLink.fieldErrors?.studentId).toBeTruthy();
    expect(invalidLink.fieldErrors?.relationship).toBeTruthy();
    expect(dbTransaction).not.toHaveBeenCalled();

    await expect(
      unlinkParentStudentAction("bad-parent", STUDENT_ID),
    ).resolves.toEqual({
      status: "error",
      message: "Invalid parent-student link.",
    });
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("rejects parents and students from outside the active school", async () => {
    const missingParent = createTx([[]]);
    dbTransaction.mockImplementationOnce(async (callback) => callback(missingParent.tx));

    const parentResult = await linkParentStudentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      linkForm(),
    );

    expect(parentResult).toEqual({
      status: "error",
      message: "The selected parent no longer exists.",
      fieldErrors: { parentId: "Select a parent in the active school." },
    });
    expect(
      missingParent.selectConditionSets.every((conditions) => {
        const params = conditions.flatMap((condition) => paramsOf(condition));
        return params.includes(SCHOOL_ID) && !params.includes(OTHER_SCHOOL_ID);
      }),
    ).toBe(true);
    expect(missingParent.inserts).toHaveLength(0);

    const missingStudent = createTx([[parentRow], []]);
    dbTransaction.mockImplementationOnce(async (callback) => callback(missingStudent.tx));

    const studentResult = await linkParentStudentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      linkForm(),
    );

    expect(studentResult).toEqual({
      status: "error",
      message: "The selected student no longer exists.",
      fieldErrors: { studentId: "Select a student in the active school." },
    });
    expect(
      missingStudent.selectConditionSets.every((conditions) => {
        const params = conditions.flatMap((condition) => paramsOf(condition));
        return params.includes(SCHOOL_ID) && !params.includes(OTHER_SCHOOL_ID);
      }),
    ).toBe(true);
    expect(missingStudent.inserts).toHaveLength(0);
  });

  it("enforces exactly one parent or guardian account per child", async () => {
    const sameParent = createTx([
      [parentRow],
      [studentRow],
      [{ parentId: PARENT_ID, parentName: "Amina Khan" }],
    ]);
    dbTransaction.mockImplementationOnce(async (callback) => callback(sameParent.tx));

    const sameParentResult = await linkParentStudentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      linkForm(),
    );

    expect(sameParentResult.status).toBe("error");
    expect(sameParentResult.message).toContain("already linked to Amina Khan");
    expect(sameParentResult.fieldErrors?.studentId).toContain("already linked");
    expect(sameParent.inserts).toHaveLength(0);

    const otherParent = createTx([
      [parentRow],
      [studentRow],
      [{ parentId: OTHER_PARENT_ID, parentName: "Bilal Ahmed" }],
    ]);
    dbTransaction.mockImplementationOnce(async (callback) => callback(otherParent.tx));

    const otherParentResult = await linkParentStudentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      linkForm(),
    );

    expect(otherParentResult.status).toBe("error");
    expect(otherParentResult.message).toContain(
      "already linked to another parent or guardian account",
    );
    expect(otherParentResult.fieldErrors?.studentId).toContain(
      "exactly one linked parent or guardian",
    );
    expect(otherParent.inserts).toHaveLength(0);
  });

  it("links a student to a parent within the active school and records an audit log", async () => {
    const { tx, selectConditionSets, inserts } = createTx([
      [parentRow],
      [studentRow],
      [],
    ]);
    dbTransaction.mockImplementationOnce(async (callback) => callback(tx));

    const result = await linkParentStudentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      linkForm(),
    );

    expect(result).toEqual({
      status: "success",
      message: "Sara Khan was linked to Amina Khan.",
    });
    expect(selectConditionSets).toHaveLength(3);
    for (const conditions of selectConditionSets) {
      const params = conditions.flatMap((condition) => paramsOf(condition));
      expect(params).toContain(SCHOOL_ID);
      expect(params).not.toContain(OTHER_SCHOOL_ID);
    }

    const insertedLink = inserts.find((record) => record.table === studentParents);
    expect(insertedLink?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      parentId: PARENT_ID,
      studentId: STUDENT_ID,
      relationship: "mother",
      isPrimary: true,
    });

    const insertedAudit = inserts.find((record) => record.table === auditLogs);
    expect(insertedAudit?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: ADMIN_ACTOR_ID,
      action: "parent.link.created",
      entityType: "parent",
      entityId: PARENT_ID,
      metadata: expect.objectContaining({
        parentId: PARENT_ID,
        parentName: "Amina Khan",
        studentId: STUDENT_ID,
        studentName: "Sara Khan",
        admissionNumber: "ADM-2026-0001",
        relationship: "mother",
        isPrimary: true,
      }),
    });
    expect(revalidatePath).toHaveBeenCalledWith("/parents");
    expect(revalidatePath).toHaveBeenCalledWith("/lists/parents");
    expect(revalidatePath).toHaveBeenCalledWith(`/students/${STUDENT_ID}`);
    expect(revalidatePath).toHaveBeenCalledWith("/parent");
  });

  it("maps one-parent-per-child unique violations to a safe error", async () => {
    dbTransaction.mockRejectedValueOnce({ code: "23505" });

    await expect(
      linkParentStudentAction(INITIAL_ACADEMIC_FORM_STATE, linkForm()),
    ).resolves.toEqual({
      status: "error",
      message: "This student already has a linked parent or guardian account.",
      fieldErrors: {
        studentId:
          "A student can have exactly one linked parent or guardian account.",
      },
    });
  });

  it("unlinks a student from a parent within the active school and records an audit log", async () => {
    const { tx, selectConditionSets, inserts, deleteConditions } = createTx([
      [
        {
          parentId: PARENT_ID,
          studentId: STUDENT_ID,
          relationship: "mother",
          isPrimary: true,
        },
      ],
    ]);
    dbTransaction.mockImplementationOnce(async (callback) => callback(tx));

    const result = await unlinkParentStudentAction(PARENT_ID, STUDENT_ID);

    expect(result).toEqual({
      status: "success",
      message: "Student unlinked from parent.",
    });
    expect(selectConditionSets).toHaveLength(1);
    expect(paramsOf(selectConditionSets[0]?.[0])).toEqual(
      expect.arrayContaining([SCHOOL_ID, PARENT_ID, STUDENT_ID]),
    );
    expect(paramsOf(selectConditionSets[0]?.[0])).not.toContain(OTHER_SCHOOL_ID);
    expect(paramsOf(deleteConditions[0])).toEqual(
      expect.arrayContaining([SCHOOL_ID, PARENT_ID, STUDENT_ID]),
    );
    expect(paramsOf(deleteConditions[0])).not.toContain(OTHER_SCHOOL_ID);

    const insertedAudit = inserts.find((record) => record.table === auditLogs);
    expect(insertedAudit?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: ADMIN_ACTOR_ID,
      action: "parent.link.removed",
      entityType: "parent",
      entityId: PARENT_ID,
      metadata: expect.objectContaining({
        parentId: PARENT_ID,
        studentId: STUDENT_ID,
        relationship: "mother",
        isPrimary: true,
      }),
    });
  });

  it("reports a missing link without deleting or auditing", async () => {
    const { tx, inserts, deleteConditions } = createTx([[]]);
    dbTransaction.mockImplementationOnce(async (callback) => callback(tx));

    await expect(
      unlinkParentStudentAction(PARENT_ID, STUDENT_ID),
    ).resolves.toEqual({
      status: "error",
      message: "The parent-student link no longer exists.",
    });
    expect(deleteConditions).toHaveLength(0);
    expect(inserts).toHaveLength(0);
  });
});
