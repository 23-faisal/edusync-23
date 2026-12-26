import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSuperAdmin = vi.hoisted(() => vi.fn());
const hashPassword = vi.hoisted(() => vi.fn());
const dbTransaction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/schools/guards", () => ({
  requireSuperAdmin,
  SUPER_ADMIN_ONLY_MESSAGE:
    "Only Super Admin can manage schools and platform records.",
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
import { auditLogs, schools, users } from "@/lib/db/schema";
import {
  changeAdminPasswordAction,
  createSchoolAccountsUserAction,
  createSchoolAction,
  createSchoolAdminAction,
  updateSchoolAction,
  updateSchoolStatusAction,
} from "@/lib/schools/management-actions";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const SCHOOL_ID_2 = "22222222-2222-4222-8222-222222222222";
const ADMIN_ID = "33333333-3333-4333-8333-333333333333";
const SUPER_ADMIN = {
  id: "77777777-7777-4777-8777-777777777777",
  role: "super_admin" as const,
  schoolId: null,
};

type InsertRecord = { table: unknown; values: Record<string, unknown> };
type UpdateRecord = { table: unknown; values: Record<string, unknown> };

function makeThenable<T>(result: T, extra: Record<string, unknown> = {}) {
  return Object.assign(Promise.resolve(result), extra);
}

function createTx(selectResults: unknown[][]) {
  const queue = [...selectResults];
  const inserts: InsertRecord[] = [];
  const updates: UpdateRecord[] = [];

  const select = vi.fn(() => {
    const rows = queue.shift() ?? [];
    const limit = vi.fn().mockResolvedValue(rows);
    const where = vi.fn().mockReturnValue({ limit });
    const from = vi.fn().mockReturnValue({ where });
    return { from };
  });

  const insert = vi.fn((table: unknown) => ({
    values: vi.fn((values: Record<string, unknown>) => {
      inserts.push({ table, values });
      const result = [
        {
          id: `inserted-${inserts.length}`,
          ...values,
        },
      ];
      return makeThenable(result, {
        returning: (selection?: unknown) => {
          void selection;
          return Promise.resolve(result);
        },
      });
    }),
  }));

  const update = vi.fn((table: unknown) => ({
    set: vi.fn((values: Record<string, unknown>) => ({
      where: vi.fn(() => {
        updates.push({ table, values });
        const result = [{ id: "updated-record", ...values }];
        return makeThenable(result, {
          returning: (selection?: unknown) => {
            void selection;
            return Promise.resolve(result);
          },
        });
      }),
    })),
  }));

  return {
    tx: { select, insert, update },
    select,
    inserts,
    updates,
  };
}

function formData(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
}

function schoolForm(overrides: Record<string, string> = {}) {
  return formData({
    code: "greenwood",
    name: "Greenwood High School",
    contactEmail: "office@greenwood.example",
    contactPhone: "+92 300 1234567",
    address: "12 Main Road",
    website: "https://greenwood.example",
    ...overrides,
  });
}

function schoolUserForm(overrides: Record<string, string> = {}) {
  return formData({
    schoolId: SCHOOL_ID,
    fullName: "Sara Principal",
    username: "  Principal.One ",
    email: "  Principal@School.Example ",
    password: "SecurePass1",
    confirmPassword: "SecurePass1",
    ...overrides,
  });
}

function passwordForm(overrides: Record<string, string> = {}) {
  return formData({
    userId: ADMIN_ID,
    password: "NewPassword1",
    confirmPassword: "NewPassword1",
    ...overrides,
  });
}

const existingSchool = {
  id: SCHOOL_ID,
  code: "GREENWOOD",
  name: "Greenwood High School",
  status: "active" as const,
  contactEmail: "office@greenwood.example",
  contactPhone: "+92 300 1234567",
  address: "12 Main Road",
  website: "https://greenwood.example",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

describe("super admin management action authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireSuperAdmin.mockResolvedValue(SUPER_ADMIN);
    hashPassword.mockResolvedValue("hashed-password");
  });

  it("blocks every school management action when the actor is not Super Admin", async () => {
    requireSuperAdmin.mockRejectedValue(
      new Error("Only Super Admin can manage schools and platform records."),
    );

    const calls = [
      () => createSchoolAction(INITIAL_ACADEMIC_FORM_STATE, schoolForm()),
      () =>
        updateSchoolAction(
          INITIAL_ACADEMIC_FORM_STATE,
          schoolForm({ id: SCHOOL_ID }),
        ),
      () => updateSchoolStatusAction(SCHOOL_ID, "suspended"),
      () =>
        createSchoolAdminAction(
          INITIAL_ACADEMIC_FORM_STATE,
          schoolUserForm(),
        ),
      () =>
        createSchoolAccountsUserAction(
          INITIAL_ACADEMIC_FORM_STATE,
          schoolUserForm(),
        ),
      () =>
        changeAdminPasswordAction(
          INITIAL_ACADEMIC_FORM_STATE,
          passwordForm(),
        ),
    ];

    for (const call of calls) {
      await expect(call()).rejects.toThrow(/Only Super Admin/);
    }

    expect(dbTransaction).not.toHaveBeenCalled();
    expect(hashPassword).not.toHaveBeenCalled();
  });
});

describe("super admin management action validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireSuperAdmin.mockResolvedValue(SUPER_ADMIN);
    hashPassword.mockResolvedValue("hashed-password");
  });

  it("returns validation errors before touching the database", async () => {
    const created = await createSchoolAction(
      INITIAL_ACADEMIC_FORM_STATE,
      schoolForm({
        code: "x",
        name: "A",
        contactEmail: "not-an-email",
        website: "not-a-url",
      }),
    );

    expect(created.status).toBe("error");
    expect(created.fieldErrors?.code).toBeTruthy();
    expect(created.fieldErrors?.name).toBeTruthy();
    expect(created.fieldErrors?.contactEmail).toBeTruthy();
    expect(created.fieldErrors?.website).toBeTruthy();

    const updated = await updateSchoolAction(
      INITIAL_ACADEMIC_FORM_STATE,
      schoolForm({ id: "not-a-uuid" }),
    );
    expect(updated.status).toBe("error");
    expect(updated.fieldErrors?.id).toBeTruthy();

    const invalidUser = await createSchoolAdminAction(
      INITIAL_ACADEMIC_FORM_STATE,
      schoolUserForm({ confirmPassword: "Different1" }),
    );
    expect(invalidUser.status).toBe("error");
    expect(invalidUser.fieldErrors?.confirmPassword).toBe(
      "Passwords do not match.",
    );

    const invalidPassword = await changeAdminPasswordAction(
      INITIAL_ACADEMIC_FORM_STATE,
      passwordForm({ userId: "bad", password: "short", confirmPassword: "short" }),
    );
    expect(invalidPassword.status).toBe("error");
    expect(invalidPassword.fieldErrors?.userId).toBeTruthy();
    expect(invalidPassword.fieldErrors?.password).toBeTruthy();

    expect(
      await updateSchoolStatusAction("not-a-uuid", "suspended"),
    ).toEqual({
      status: "error",
      message: "Invalid school status update.",
    });
    expect(
      await updateSchoolStatusAction(SCHOOL_ID, "archived"),
    ).toEqual({
      status: "error",
      message: "Invalid school status update.",
    });

    expect(dbTransaction).not.toHaveBeenCalled();
    expect(hashPassword).not.toHaveBeenCalled();
  });

  it("rejects the reserved platform School ID", async () => {
    const created = await createSchoolAction(
      INITIAL_ACADEMIC_FORM_STATE,
      schoolForm({ code: "  platform " }),
    );

    expect(created).toEqual({
      status: "error",
      message: "This School ID is reserved for platform administration.",
      fieldErrors: {
        code: "Choose a different School ID.",
      },
    });
    expect(dbTransaction).not.toHaveBeenCalled();

    const updated = await updateSchoolAction(
      INITIAL_ACADEMIC_FORM_STATE,
      schoolForm({ id: SCHOOL_ID, code: "platform" }),
    );
    expect(updated).toEqual({
      status: "error",
      message: "This School ID is reserved for platform administration.",
      fieldErrors: {
        code: "Choose a different School ID.",
      },
    });
    expect(dbTransaction).not.toHaveBeenCalled();
  });
});

describe("school management actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireSuperAdmin.mockResolvedValue(SUPER_ADMIN);
    hashPassword.mockResolvedValue("hashed-password");
  });

  it("creates a school and writes a school-scoped audit log", async () => {
    const { tx, inserts } = createTx([[]]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await createSchoolAction(
      INITIAL_ACADEMIC_FORM_STATE,
      schoolForm(),
    );

    expect(result.status).toBe("success");
    expect(inserts).toHaveLength(2);
    expect(inserts[0]?.table).toBe(schools);
    expect(inserts[0]?.values).toMatchObject({
      code: "GREENWOOD",
      name: "Greenwood High School",
      contactEmail: "office@greenwood.example",
      status: "active",
    });
    expect(inserts[1]?.table).toBe(auditLogs);
    expect(inserts[1]?.values).toMatchObject({
      schoolId: "inserted-1",
      actorId: SUPER_ADMIN.id,
      action: "school.created",
      entityType: "school",
      entityId: "inserted-1",
    });
  });

  it("rejects duplicate school codes before inserting", async () => {
    const { tx, inserts } = createTx([[{ id: SCHOOL_ID }]]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await createSchoolAction(
      INITIAL_ACADEMIC_FORM_STATE,
      schoolForm(),
    );

    expect(result).toEqual({
      status: "error",
      message: "A school with this School ID already exists.",
      fieldErrors: { code: "This School ID is already in use." },
    });
    expect(inserts).toHaveLength(0);
  });

  it("updates school details with previous and current values in history", async () => {
    const { tx, inserts, updates } = createTx([[existingSchool], []]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await updateSchoolAction(
      INITIAL_ACADEMIC_FORM_STATE,
      schoolForm({
        id: SCHOOL_ID,
        code: "greenwood-new",
        name: "Greenwood Academy",
        contactPhone: "",
      }),
    );

    expect(result.status).toBe("success");
    expect(updates).toHaveLength(1);
    expect(updates[0]?.table).toBe(schools);
    expect(updates[0]?.values).toMatchObject({
      code: "GREENWOOD-NEW",
      name: "Greenwood Academy",
      contactPhone: null,
    });
    expect(inserts).toHaveLength(1);
    expect(inserts[0]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: SUPER_ADMIN.id,
      action: "school.updated",
      entityType: "school",
      entityId: SCHOOL_ID,
      metadata: expect.objectContaining({
        previous: expect.objectContaining({
          code: "GREENWOOD",
          name: "Greenwood High School",
        }),
        current: expect.objectContaining({
          code: "GREENWOOD-NEW",
          name: "Greenwood Academy",
        }),
      }),
    });
  });

  it("rejects a conflicting School ID when updating", async () => {
    const { tx, inserts, updates } = createTx([
      [existingSchool],
      [{ id: SCHOOL_ID_2 }],
    ]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await updateSchoolAction(
      INITIAL_ACADEMIC_FORM_STATE,
      schoolForm({ id: SCHOOL_ID, code: "other" }),
    );

    expect(result).toEqual({
      status: "error",
      message: "A school with this School ID already exists.",
      fieldErrors: { code: "This School ID is already in use." },
    });
    expect(updates).toHaveLength(0);
    expect(inserts).toHaveLength(0);
  });

  it("suspends and reactivates schools with audited status transitions", async () => {
    const suspendedTx = createTx([[existingSchool]]);
    dbTransaction.mockImplementationOnce(async (callback) => callback(suspendedTx.tx));

    const suspended = await updateSchoolStatusAction(SCHOOL_ID, "suspended");
    expect(suspended.status).toBe("success");
    expect(suspendedTx.updates).toHaveLength(1);
    expect(suspendedTx.updates[0]?.values).toMatchObject({
      status: "suspended",
    });
    expect(suspendedTx.inserts).toHaveLength(1);
    expect(suspendedTx.inserts[0]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: SUPER_ADMIN.id,
      action: "school.suspended",
      entityType: "school",
      entityId: SCHOOL_ID,
      metadata: {
        code: "GREENWOOD",
        name: "Greenwood High School",
        previousStatus: "active",
        newStatus: "suspended",
      },
    });

    const reactivateTx = createTx([
      [{ ...existingSchool, status: "suspended" }],
    ]);
    dbTransaction.mockImplementationOnce(async (callback) => callback(reactivateTx.tx));

    const reactivated = await updateSchoolStatusAction(SCHOOL_ID, "active");
    expect(reactivated.status).toBe("success");
    expect(reactivateTx.updates[0]?.values).toMatchObject({ status: "active" });
    expect(reactivateTx.inserts[0]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      action: "school.reactivated",
      metadata: expect.objectContaining({
        previousStatus: "suspended",
        newStatus: "active",
      }),
    });
  });

  it("does not rewrite history when the school already has the requested status", async () => {
    const { tx, inserts, updates } = createTx([[existingSchool]]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await updateSchoolStatusAction(SCHOOL_ID, "active");

    expect(result).toEqual({
      status: "success",
      message: '"Greenwood High School" is already active.',
    });
    expect(updates).toHaveLength(0);
    expect(inserts).toHaveLength(0);
  });

  it("onboards a school administrator with normalized credentials and audit log", async () => {
    const { tx, inserts } = createTx([
      [
        {
          id: SCHOOL_ID,
          code: "GREENWOOD",
          name: "Greenwood High School",
        },
      ],
      [],
      [],
    ]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await createSchoolAdminAction(
      INITIAL_ACADEMIC_FORM_STATE,
      schoolUserForm(),
    );

    expect(result.status).toBe("success");
    expect(hashPassword).toHaveBeenCalledWith("SecurePass1");
    expect(inserts).toHaveLength(2);
    expect(inserts[0]?.table).toBe(users);
    expect(inserts[0]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      name: "Sara Principal",
      username: "principal.one",
      email: "principal@school.example",
      passwordHash: "hashed-password",
      role: "admin",
      isActive: true,
    });
    expect(inserts[1]?.table).toBe(auditLogs);
    expect(inserts[1]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: SUPER_ADMIN.id,
      action: "school_admin.onboarded",
      entityType: "user",
      entityId: "inserted-1",
      metadata: expect.objectContaining({
        username: "principal.one",
        email: "principal@school.example",
        role: "admin",
        schoolCode: "GREENWOOD",
      }),
    });
  });

  it("onboards a school accounts user with the accounts role", async () => {
    const { tx, inserts } = createTx([
      [
        {
          id: SCHOOL_ID,
          code: "GREENWOOD",
          name: "Greenwood High School",
        },
      ],
      [],
      [],
    ]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await createSchoolAccountsUserAction(
      INITIAL_ACADEMIC_FORM_STATE,
      schoolUserForm({ fullName: "Accounts Officer", username: "accounts" }),
    );

    expect(result.status).toBe("success");
    expect(inserts[0]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      name: "Accounts Officer",
      username: "accounts",
      role: "accounts",
      isActive: true,
    });
    expect(inserts[1]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      action: "school_accounts_user.onboarded",
      metadata: expect.objectContaining({ role: "accounts" }),
    });
  });

  it("rejects a username already used in the target school", async () => {
    const { tx, inserts } = createTx([
      [
        {
          id: SCHOOL_ID,
          code: "GREENWOOD",
          name: "Greenwood High School",
        },
      ],
      [{ id: ADMIN_ID }],
    ]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await createSchoolAdminAction(
      INITIAL_ACADEMIC_FORM_STATE,
      schoolUserForm(),
    );

    expect(result).toEqual({
      status: "error",
      message: "This username is already in use at this school.",
      fieldErrors: { username: "This username is already in use." },
    });
    expect(inserts).toHaveLength(0);
  });

  it("changes only a school administrator password and records audit history", async () => {
    const targetAdmin = {
      id: ADMIN_ID,
      name: "Sara Principal",
      username: "principal.one",
      email: "principal@school.example",
      role: "admin",
      schoolId: SCHOOL_ID,
    };
    const { tx, inserts, updates } = createTx([[targetAdmin]]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await changeAdminPasswordAction(
      INITIAL_ACADEMIC_FORM_STATE,
      passwordForm(),
    );

    expect(result.status).toBe("success");
    expect(hashPassword).toHaveBeenCalledWith("NewPassword1");
    expect(updates).toHaveLength(1);
    expect(updates[0]?.table).toBe(users);
    expect(updates[0]?.values).toMatchObject({
      passwordHash: "hashed-password",
    });
    expect(inserts).toHaveLength(1);
    expect(inserts[0]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: SUPER_ADMIN.id,
      action: "admin.password_changed",
      entityType: "user",
      entityId: ADMIN_ID,
      metadata: {
        fullName: "Sara Principal",
        username: "principal.one",
        email: "principal@school.example",
        role: "admin",
      },
    });
    expect(JSON.stringify(inserts[0]?.values)).not.toContain("NewPassword1");
    expect(JSON.stringify(inserts[0]?.values)).not.toContain(
      "hashed-password",
    );
  });

  it("refuses to change passwords for non-admin or missing accounts", async () => {
    const { tx, inserts, updates } = createTx([[]]);
    dbTransaction.mockImplementation(async (callback) => callback(tx));

    const result = await changeAdminPasswordAction(
      INITIAL_ACADEMIC_FORM_STATE,
      passwordForm(),
    );

    expect(result).toEqual({
      status: "error",
      message: "The selected school administrator was not found.",
    });
    expect(updates).toHaveLength(0);
    expect(inserts).toHaveLength(0);
  });
});
