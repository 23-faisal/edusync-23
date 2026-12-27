import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSchoolPermissionActionContext = vi.hoisted(() => vi.fn());
const hashPassword = vi.hoisted(() => vi.fn());
const dbTransaction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/schools/context", () => ({
  requireSchoolPermissionActionContext,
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
import { auditLogs, users } from "@/lib/db/schema";
import {
  changeSchoolUserPasswordAction,
  createAccountsUserAction,
  removeAccountsUserAction,
} from "@/lib/schools/account-actions";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ACCOUNTS_USER_ID = "33333333-3333-4333-8333-333333333333";
const ADMIN_ID = "44444444-4444-4444-8444-444444444444";
const ADMIN_ACTOR_ID = "55555555-5555-4555-8555-555555555555";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

function actorContext(schoolId = SCHOOL_ID) {
  return {
    user: {
      id: ADMIN_ACTOR_ID,
      role: "admin" as const,
      schoolId,
      isGuest: false,
    },
    schoolId,
    school: {
      id: schoolId,
      code: schoolId === SCHOOL_ID ? "EDUSYNC23" : "GREENWOOD",
      name: schoolId === SCHOOL_ID ? "EduSync 23 Demo School" : "Greenwood High School",
    },
  };
}

type InsertRecord = { table: unknown; values: Record<string, unknown> };
type UpdateRecord = { table: unknown; values: Record<string, unknown> };
type DeleteRecord = { table: unknown; condition: unknown };

function makeThenable<T>(result: T, extra: Record<string, unknown> = {}) {
  return Object.assign(Promise.resolve(result), extra);
}

function createTx(selectResults: unknown[][]) {
  const queue = [...selectResults];
  const selectConditions: unknown[] = [];
  const inserts: InsertRecord[] = [];
  const updates: UpdateRecord[] = [];
  const deletes: DeleteRecord[] = [];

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

  const update = vi.fn((table: unknown) => ({
    set: vi.fn((values: Record<string, unknown>) => ({
      where: vi.fn((condition: unknown) => {
        updates.push({ table, values });
        return makeThenable([{ id: "updated", ...values }], {
          condition,
        });
      }),
    })),
  }));

  const remove = vi.fn((table: unknown) => ({
    where: vi.fn((condition: unknown) => {
      deletes.push({ table, condition });
      return Promise.resolve();
    }),
  }));

  return {
    tx: {
      select,
      insert,
      update,
      delete: remove,
    },
    selectConditions,
    inserts,
    updates,
    deletes,
  };
}

function formData(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
}

function accountsUserForm(overrides: Record<string, string> = {}) {
  return formData({
    fullName: "Ayesha Finance",
    username: "  Accounts.Two ",
    email: "  Accounts.Two@School.Example ",
    password: "SecurePass1",
    confirmPassword: "SecurePass1",
    ...overrides,
  });
}

function passwordForm(overrides: Record<string, string> = {}) {
  return formData({
    userId: ACCOUNTS_USER_ID,
    password: "NewPassword1",
    confirmPassword: "NewPassword1",
    ...overrides,
  });
}

const accountsTarget = {
  id: ACCOUNTS_USER_ID,
  name: "Ayesha Finance",
  username: "accounts",
  email: "accounts@school.example",
  role: "accounts" as const,
};

describe("school account provisioning authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireSchoolPermissionActionContext.mockResolvedValue(actorContext());
    hashPassword.mockResolvedValue("hashed-password");
  });

  it("guards each action with the appropriate account permission", async () => {
    requireSchoolPermissionActionContext.mockRejectedValueOnce(
      new Error("denied"),
    );
    await expect(
      createAccountsUserAction(INITIAL_ACADEMIC_FORM_STATE, accountsUserForm()),
    ).rejects.toThrow("denied");
    expect(requireSchoolPermissionActionContext).toHaveBeenLastCalledWith(
      "account.accounts_user.manage",
    );

    requireSchoolPermissionActionContext.mockRejectedValueOnce(
      new Error("denied"),
    );
    await expect(removeAccountsUserAction(ACCOUNTS_USER_ID)).rejects.toThrow(
      "denied",
    );
    expect(requireSchoolPermissionActionContext).toHaveBeenLastCalledWith(
      "account.accounts_user.manage",
    );

    requireSchoolPermissionActionContext.mockRejectedValueOnce(
      new Error("denied"),
    );
    await expect(
      changeSchoolUserPasswordAction(
        INITIAL_ACADEMIC_FORM_STATE,
        passwordForm(),
      ),
    ).rejects.toThrow("denied");
    expect(requireSchoolPermissionActionContext).toHaveBeenLastCalledWith(
      "account.password.change_school_user",
    );

    expect(dbTransaction).not.toHaveBeenCalled();
    expect(hashPassword).not.toHaveBeenCalled();
  });

  it("returns validation errors before touching the database or hashing", async () => {
    const invalidCreate = await createAccountsUserAction(
      INITIAL_ACADEMIC_FORM_STATE,
      accountsUserForm({
        username: "ab",
        email: "not-an-email",
        password: "weakpassword",
        confirmPassword: "different",
      }),
    );

    expect(invalidCreate.status).toBe("error");
    expect(invalidCreate.fieldErrors?.username).toBeTruthy();
    expect(invalidCreate.fieldErrors?.email).toBeTruthy();
    expect(invalidCreate.fieldErrors?.password).toBeTruthy();
    expect(invalidCreate.fieldErrors?.confirmPassword).toBe(
      "Passwords do not match.",
    );

    const invalidPassword = await changeSchoolUserPasswordAction(
      INITIAL_ACADEMIC_FORM_STATE,
      passwordForm({
        userId: "not-a-uuid",
        password: "short",
        confirmPassword: "different",
      }),
    );

    expect(invalidPassword.status).toBe("error");
    expect(invalidPassword.fieldErrors?.userId).toBeTruthy();
    expect(invalidPassword.fieldErrors?.password).toBeTruthy();
    expect(invalidPassword.fieldErrors?.confirmPassword).toBe(
      "Passwords do not match.",
    );

    await expect(removeAccountsUserAction("not-a-uuid")).resolves.toEqual({
      status: "error",
      message: "Invalid accounts user.",
    });

    expect(dbTransaction).not.toHaveBeenCalled();
    expect(hashPassword).not.toHaveBeenCalled();
  });
});

describe("school-managed accounts users", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireSchoolPermissionActionContext.mockResolvedValue(actorContext());
    hashPassword.mockResolvedValue("hashed-password");
  });

  it("creates an Accounts user strictly inside the active school with an audit log", async () => {
    const { tx, selectConditions, inserts } = createTx([[], []]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await createAccountsUserAction(
      INITIAL_ACADEMIC_FORM_STATE,
      accountsUserForm(),
    );

    expect(result.status).toBe("success");
    expect(hashPassword).toHaveBeenCalledWith("SecurePass1");
    expect(selectConditions).toHaveLength(2);
    for (const condition of selectConditions) {
      expect(paramsOf(condition)).toContain(SCHOOL_ID);
    }
    expect(paramsOf(selectConditions[0])).toContain("accounts.two");
    expect(paramsOf(selectConditions[1])).toContain("accounts.two@school.example");
    expect(paramsOf(selectConditions[0])).not.toContain(OTHER_SCHOOL_ID);

    expect(inserts).toHaveLength(2);
    expect(inserts[0]?.table).toBe(users);
    expect(inserts[0]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      name: "Ayesha Finance",
      username: "accounts.two",
      email: "accounts.two@school.example",
      passwordHash: "hashed-password",
      role: "accounts",
      isActive: true,
    });
    expect(inserts[1]?.table).toBe(auditLogs);
    expect(inserts[1]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: ADMIN_ACTOR_ID,
      action: "accounts_user.created",
      entityType: "user",
      entityId: "inserted-1",
      metadata: expect.objectContaining({
        username: "accounts.two",
        email: "accounts.two@school.example",
        role: "accounts",
        schoolCode: "EDUSYNC23",
      }),
    });
    expect(JSON.stringify(inserts[1]?.values)).not.toContain("SecurePass1");
    expect(JSON.stringify(inserts[1]?.values)).not.toContain(
      "hashed-password",
    );
  });

  it("rejects duplicate usernames or emails within the school before inserting", async () => {
    const duplicateUsernameTx = createTx([[{ id: ACCOUNTS_USER_ID }]]);
    dbTransaction.mockImplementationOnce(async (callback) =>
      callback(duplicateUsernameTx.tx),
    );

    await expect(
      createAccountsUserAction(
        INITIAL_ACADEMIC_FORM_STATE,
        accountsUserForm(),
      ),
    ).resolves.toEqual({
      status: "error",
      message: "This username is already in use at this school.",
      fieldErrors: { username: "This username is already in use." },
    });
    expect(duplicateUsernameTx.inserts).toHaveLength(0);

    const duplicateEmailTx = createTx([[], [{ id: ACCOUNTS_USER_ID }]]);
    dbTransaction.mockImplementationOnce(async (callback) =>
      callback(duplicateEmailTx.tx),
    );

    await expect(
      createAccountsUserAction(
        INITIAL_ACADEMIC_FORM_STATE,
        accountsUserForm(),
      ),
    ).resolves.toEqual({
      status: "error",
      message: "This email is already in use at this school.",
      fieldErrors: { email: "This email is already in use." },
    });
    expect(duplicateEmailTx.inserts).toHaveLength(0);
  });

  it("removes only an accounts-role user in the active school and preserves history", async () => {
    const { tx, selectConditions, inserts, deletes } = createTx([
      [accountsTarget],
    ]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await removeAccountsUserAction(ACCOUNTS_USER_ID);

    expect(result.status).toBe("success");
    expect(paramsOf(selectConditions[0])).toEqual(
      expect.arrayContaining([ACCOUNTS_USER_ID, SCHOOL_ID, "accounts"]),
    );
    expect(paramsOf(selectConditions[0])).not.toContain(OTHER_SCHOOL_ID);
    expect(deletes).toHaveLength(1);
    expect(deletes[0]?.table).toBe(users);
    expect(paramsOf(deletes[0]?.condition)).toEqual(
      expect.arrayContaining([ACCOUNTS_USER_ID, SCHOOL_ID, "accounts"]),
    );
    expect(inserts).toHaveLength(1);
    expect(inserts[0]?.table).toBe(auditLogs);
    expect(inserts[0]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: ADMIN_ACTOR_ID,
      action: "accounts_user.removed",
      entityType: "user",
      entityId: ACCOUNTS_USER_ID,
      metadata: expect.objectContaining({
        fullName: "Ayesha Finance",
        username: "accounts",
        email: "accounts@school.example",
        role: "accounts",
      }),
    });
  });

  it("does not remove a non-accounts account or another school's user", async () => {
    const { tx, inserts, deletes } = createTx([[]]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await removeAccountsUserAction(ACCOUNTS_USER_ID);

    expect(result).toEqual({
      status: "error",
      message: "The selected accounts user was not found in this school.",
    });
    expect(deletes).toHaveLength(0);
    expect(inserts).toHaveLength(0);
  });
});

describe("school-managed password changes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireSchoolPermissionActionContext.mockResolvedValue(actorContext());
    hashPassword.mockResolvedValue("hashed-password");
  });

  it.each(["accounts", "class_teacher", "teacher", "student", "parent"] as const)(
    "updates a %s password within the active school and writes a safe audit log",
    async (role) => {
      const target = { ...accountsTarget, role };
      const { tx, selectConditions, inserts, updates } = createTx([[target]]);
      dbTransaction.mockImplementation(async (callback) => callback(tx));

      const result = await changeSchoolUserPasswordAction(
        INITIAL_ACADEMIC_FORM_STATE,
        passwordForm(),
      );

      expect(result.status).toBe("success");
      expect(hashPassword).toHaveBeenCalledWith("NewPassword1");
      expect(paramsOf(selectConditions[0])).toEqual(
        expect.arrayContaining([ACCOUNTS_USER_ID, SCHOOL_ID]),
      );
      expect(paramsOf(selectConditions[0])).not.toContain(OTHER_SCHOOL_ID);
      expect(updates).toHaveLength(1);
      expect(updates[0]?.table).toBe(users);
      expect(updates[0]?.values).toMatchObject({
        passwordHash: "hashed-password",
      });
      expect(inserts).toHaveLength(1);
      expect(inserts[0]?.table).toBe(auditLogs);
      expect(inserts[0]?.values).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ADMIN_ACTOR_ID,
        action: "school_user.password_changed",
        entityType: "user",
        entityId: ACCOUNTS_USER_ID,
        metadata: expect.objectContaining({
          username: "accounts",
          role,
        }),
      });
      expect(JSON.stringify(inserts.map((record) => record.values))).not.toContain(
        "NewPassword1",
      );
      expect(JSON.stringify(inserts.map((record) => record.values))).not.toContain(
      "hashed-password",
    );
    },
  );

  it("refuses to change an Administrator password through the school-user path", async () => {
    const { tx, inserts, updates } = createTx([
      [{ ...accountsTarget, id: ADMIN_ID, role: "admin" }],
    ]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await changeSchoolUserPasswordAction(
      INITIAL_ACADEMIC_FORM_STATE,
      passwordForm({ userId: ADMIN_ID }),
    );

    expect(result).toEqual({
      status: "error",
      message: "Administrator passwords can only be changed by Super Admin.",
    });
    expect(updates).toHaveLength(0);
    expect(inserts).toHaveLength(0);
  });

  it("refuses to change an account outside the active school", async () => {
    const { tx, inserts, updates } = createTx([[]]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await changeSchoolUserPasswordAction(
      INITIAL_ACADEMIC_FORM_STATE,
      passwordForm(),
    );

    expect(result).toEqual({
      status: "error",
      message: "The selected account was not found in this school.",
    });
    expect(updates).toHaveLength(0);
    expect(inserts).toHaveLength(0);
  });
});
