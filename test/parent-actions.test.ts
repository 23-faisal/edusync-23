import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const requireParentManager = vi.hoisted(() => vi.fn());
const hashPassword = vi.hoisted(() => vi.fn());
const dbTransaction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/parents/access", () => ({
  requireParentManager,
  PARENT_GUEST_READ_ONLY_MESSAGE:
    "Guest preview mode is read-only. Sign in as an administrator to change parent records.",
}));

vi.mock("@/lib/auth/password", () => ({
  hashPassword,
}));

vi.mock("@/lib/db", () => ({
  db: { transaction: dbTransaction },
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { auditLogs, parents, users } from "@/lib/db/schema";
import { createParentAction } from "@/lib/parents/actions";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ADMIN_ACTOR_ID = "33333333-3333-4333-8333-333333333333";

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

function makeThenable<T>(result: T, extra: Record<string, unknown> = {}) {
  return Object.assign(Promise.resolve(result), extra);
}

function createTx(selectResults: unknown[][]) {
  const queue = [...selectResults];
  const selectConditions: unknown[] = [];
  const inserts: InsertRecord[] = [];

  const select = vi.fn(() => {
    const rows = queue.shift() ?? [];
    const limit = vi.fn().mockResolvedValue(rows);
    const where = vi.fn((condition: unknown) => {
      selectConditions.push(condition);
      return { limit };
    });
    const from = vi.fn().mockReturnValue({ where });
    return { from };
  });

  const insert = vi.fn((table: unknown) => ({
    values: vi.fn((values: Record<string, unknown>) => {
      inserts.push({ table, values });
      const result = [{ id: `inserted-${inserts.length}`, ...values }];
      return makeThenable(result, {
        returning: () => Promise.resolve(result),
      });
    }),
  }));

  return { tx: { select, insert }, selectConditions, inserts };
}

function formData(values: Record<string, string>) {
  const data = new FormData();

  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }

  return data;
}

function parentForm(overrides: Record<string, string> = {}) {
  return formData({
    fullName: "Amina Khan",
    phone: "+92 300 1234567",
    occupation: "Engineer",
    address: "12 School Street",
    password: "Parent123",
    confirmPassword: "Parent123",
    ...overrides,
  });
}

function candidateValues(condition: unknown) {
  return paramsOf(condition).filter(
    (value): value is string =>
      typeof value === "string" &&
      (value.startsWith("parent.") || value.includes("@")),
  );
}

describe("parent account provisioning", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireParentManager.mockResolvedValue(actorContext());
    hashPassword.mockResolvedValue("hashed-password");
  });

  it("lets the access guard handle guest and disallowed actions", async () => {
    requireParentManager.mockRejectedValueOnce(new Error("denied"));

    await expect(
      createParentAction(INITIAL_ACADEMIC_FORM_STATE, parentForm()),
    ).rejects.toThrow("denied");

    expect(dbTransaction).not.toHaveBeenCalled();
    expect(hashPassword).not.toHaveBeenCalled();
  });

  it("returns validation errors before hashing or touching the database", async () => {
    const result = await createParentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      parentForm({
        fullName: "A",
        phone: "1".repeat(31),
        password: "weakpassword",
        confirmPassword: "different",
      }),
    );

    expect(result.status).toBe("error");
    expect(result.fieldErrors?.fullName).toBeTruthy();
    expect(result.fieldErrors?.phone).toBeTruthy();
    expect(result.fieldErrors?.password).toBeTruthy();
    expect(result.fieldErrors?.confirmPassword).toBe("Passwords do not match.");
    expect(dbTransaction).not.toHaveBeenCalled();
    expect(hashPassword).not.toHaveBeenCalled();
  });

  it("creates a parent account and profile strictly inside the active school with an audit log", async () => {
    const { tx, selectConditions, inserts } = createTx([[]]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await createParentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      parentForm(),
    );

    expect(result.status).toBe("success");
    expect(result.message).toMatch(/parent\.amina\.khan\.[a-f0-9]{8}/);
    expect(hashPassword).toHaveBeenCalledWith("Parent123");
    expect(selectConditions).toHaveLength(1);
    expect(paramsOf(selectConditions[0])).toContain(SCHOOL_ID);
    expect(paramsOf(selectConditions[0])).not.toContain(OTHER_SCHOOL_ID);

    const insertedUser = inserts.find((record) => record.table === users);
    expect(insertedUser?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      name: "Amina Khan",
      role: "parent",
      isActive: true,
      passwordHash: "hashed-password",
    });
    expect(insertedUser?.values.username).toMatch(
      /^parent\.amina\.khan\.[a-f0-9]{8}$/,
    );
    expect(insertedUser?.values.email).toBe(
      `${insertedUser?.values.username}@edusync23.parents.edusync23.local`,
    );

    const insertedParent = inserts.find((record) => record.table === parents);
    expect(insertedParent?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      userId: "inserted-1",
      phone: "+92 300 1234567",
      occupation: "Engineer",
      address: "12 School Street",
    });

    const insertedAudit = inserts.find(
      (record) => record.table === auditLogs,
    );
    expect(insertedAudit?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: ADMIN_ACTOR_ID,
      action: "parent.created",
      entityType: "parent",
      entityId: "inserted-2",
      metadata: expect.objectContaining({
        fullName: "Amina Khan",
        username: insertedUser?.values.username,
        email: insertedUser?.values.email,
        role: "parent",
        schoolCode: "EDUSYNC23",
      }),
    });
    expect(JSON.stringify(insertedAudit?.values)).not.toContain("Parent123");
    expect(JSON.stringify(insertedAudit?.values)).not.toContain(
      "hashed-password",
    );
  });

  it("retries generated login collisions within the same school", async () => {
    const { tx, selectConditions, inserts } = createTx([
      [{ id: "existing-user" }],
      [],
    ]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await createParentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      parentForm(),
    );

    expect(result.status).toBe("success");
    expect(selectConditions).toHaveLength(2);
    for (const condition of selectConditions) {
      expect(paramsOf(condition)).toContain(SCHOOL_ID);
    }

    const firstCandidate = candidateValues(selectConditions[0])[0];
    const insertedUser = inserts.find((record) => record.table === users);
    expect(insertedUser?.values.username).not.toBe(firstCandidate);
    expect(insertedUser?.values.username).toMatch(
      /^parent\.amina\.khan\.[a-f0-9]{8}$/,
    );
  });

  it("fails safely after repeated login collisions", async () => {
    const { tx, inserts } = createTx([
      [{ id: "conflict-1" }],
      [{ id: "conflict-2" }],
      [{ id: "conflict-3" }],
      [{ id: "conflict-4" }],
      [{ id: "conflict-5" }],
    ]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await createParentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      parentForm(),
    );

    expect(result).toEqual({
      status: "error",
      message: "Unable to generate a unique parent login. Please try again.",
    });
    expect(inserts).toHaveLength(0);
  });

  it("maps unique constraint violations to a safe error", async () => {
    dbTransaction.mockRejectedValueOnce({ code: "23505" });

    const result = await createParentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      parentForm(),
    );

    expect(result).toEqual({
      status: "error",
      message:
        "A parent account with this login already exists. Please try again.",
    });
  });
});
