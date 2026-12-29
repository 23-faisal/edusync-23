import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSchoolActionContext = vi.hoisted(() => vi.fn());
const dbTransaction = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/lib/schools/context", () => ({
  requireSchoolActionContext,
  toScopedActor: (context: {
    user: Record<string, unknown>;
    schoolId: string;
    scope: unknown;
  }) => ({
    ...context.user,
    schoolId: context.schoolId,
    scope: context.scope,
  }),
}));

vi.mock("@/lib/db", () => ({
  db: { transaction: dbTransaction },
}));

vi.mock("next/cache", () => ({
  revalidatePath,
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { STAFF_ATTENDANCE_GUEST_READ_ONLY_MESSAGE } from "@/lib/attendance/access";
import { PermissionDeniedError } from "@/lib/auth/permissions";
import {
  markOwnStaffAttendanceAction,
  markStaffAttendanceAction,
} from "@/lib/attendance/staff-actions";
import { auditLogs, staffAttendance } from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const STAFF_ID = "44444444-4444-4444-8444-444444444444";
const ATTENDANCE_ID = "55555555-5555-4555-8555-555555555555";
const DATE = "2026-09-14";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

function actorContext(role: UserRole, isGuest = false) {
  return {
    user: {
      id: ACTOR_ID,
      role,
      schoolId: role === "super_admin" ? null : SCHOOL_ID,
      isGuest,
    },
    schoolId: SCHOOL_ID,
    school: {
      id: SCHOOL_ID,
      code: "EDUSYNC23",
      name: "EduSync 23 Demo School",
    },
    isSuperAdmin: role === "super_admin",
    isGuest,
    scope: { schoolId: SCHOOL_ID, isSuperAdmin: role === "super_admin" },
  };
}

type InsertRecord = { table: unknown; values: unknown };
type UpdateRecord = {
  table: unknown;
  values: Record<string, unknown>;
  condition: unknown;
};
type SelectRecord = {
  rows: unknown[];
  conditions: unknown[];
};

function makeThenable<T>(result: T, extra: Record<string, unknown> = {}) {
  return Object.assign(Promise.resolve(result), extra);
}

function createTx(
  selectResults: unknown[][],
  options: { insertError?: unknown } = {},
) {
  const queue = [...selectResults];
  const records: SelectRecord[] = [];
  const inserts: InsertRecord[] = [];
  const updates: UpdateRecord[] = [];

  const select = vi.fn(() => {
    const record: SelectRecord = {
      rows: queue.shift() ?? [],
      conditions: [],
    };
    records.push(record);

    const chain: Record<string, unknown> = {};
    chain.from = vi.fn(() => chain);
    chain.where = vi.fn((condition?: unknown) => {
      if (condition) {
        record.conditions.push(condition);
      }
      return makeThenable(record.rows, {
        limit: vi.fn().mockResolvedValue(record.rows),
      });
    });

    return chain;
  });

  const insert = vi.fn((table: unknown) => ({
    values: vi.fn((values: unknown) => {
      if (options.insertError) {
        throw options.insertError;
      }

      inserts.push({ table, values });
      return Promise.resolve([]);
    }),
  }));

  const update = vi.fn((table: unknown) => ({
    set: vi.fn((values: Record<string, unknown>) => ({
      where: vi.fn((condition: unknown) => {
        updates.push({ table, values, condition });
        return Promise.resolve([]);
      }),
    })),
  }));

  return { tx: { select, insert, update }, records, inserts, updates };
}

function paramsOfRecord(record: SelectRecord | undefined): unknown[] {
  return (record?.conditions ?? []).flatMap((condition) =>
    paramsOf(condition),
  );
}

function formData(values: Record<string, string>) {
  const data = new FormData();

  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }

  return data;
}

function setupTransaction(
  selectResults: unknown[][],
  options: { insertError?: unknown } = {},
) {
  const context = createTx(selectResults, options);
  dbTransaction.mockImplementation(async (callback) => callback(context.tx));
  return context;
}

const staffTarget = {
  id: ACTOR_ID,
  name: "Sara Staff",
  username: "sara.staff",
  role: "teacher",
};

describe("staff attendance actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns guest read-only errors without touching the database", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("admin", true),
    );
    const selfResult = await markOwnStaffAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({ date: DATE, status: "present", remarks: "" }),
    );
    expect(selfResult).toMatchObject({
      status: "error",
      message: STAFF_ATTENDANCE_GUEST_READ_ONLY_MESSAGE,
    });

    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("admin", true),
    );
    const adminResult = await markStaffAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({
        userId: STAFF_ID,
        date: DATE,
        status: "present",
        remarks: "",
      }),
    );
    expect(adminResult).toMatchObject({
      status: "error",
      message: STAFF_ATTENDANCE_GUEST_READ_ONLY_MESSAGE,
    });
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("rejects roles without staff attendance permissions", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("student"),
    );
    await expect(
      markOwnStaffAttendanceAction(
        INITIAL_ACADEMIC_FORM_STATE,
        formData({ date: DATE, status: "present", remarks: "" }),
      ),
    ).rejects.toBeInstanceOf(PermissionDeniedError);

    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("teacher"),
    );
    await expect(
      markStaffAttendanceAction(
        INITIAL_ACADEMIC_FORM_STATE,
        formData({
          userId: STAFF_ID,
          date: DATE,
          status: "present",
          remarks: "",
        }),
      ),
    ).rejects.toBeInstanceOf(PermissionDeniedError);
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("validates staff attendance payloads before opening a transaction", async () => {
    requireSchoolActionContext.mockResolvedValue(actorContext("teacher"));
    const invalidSelf = await markOwnStaffAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({ date: "2026-02-30", status: "unknown", remarks: "" }),
    );
    expect(invalidSelf.status).toBe("error");
    expect(invalidSelf.fieldErrors?.date).toBeTruthy();
    expect(invalidSelf.fieldErrors?.status).toBeTruthy();

    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("admin"),
    );
    const invalidAdmin = await markStaffAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({
        userId: "bad-id",
        date: "bad-date",
        status: "present",
        remarks: "",
      }),
    );
    expect(invalidAdmin.status).toBe("error");
    expect(invalidAdmin.fieldErrors?.userId).toBeTruthy();
    expect(invalidAdmin.fieldErrors?.date).toBeTruthy();
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("marks a staff member's own attendance and records an audit log", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("teacher"),
    );
    const { records, inserts } = setupTransaction([[staffTarget], []]);

    const result = await markOwnStaffAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({
        date: DATE,
        status: "late",
        remarks: "Arrived at 9:15",
      }),
    );

    expect(result).toEqual({
      status: "success",
      message: `Your attendance for ${DATE} was marked as Late.`,
    });
    const targetParams = paramsOfRecord(records[0]);
    expect(targetParams).toEqual(
      expect.arrayContaining([
        ACTOR_ID,
        SCHOOL_ID,
        true,
        "admin",
        "accounts",
        "class_teacher",
        "teacher",
      ]),
    );
    expect(targetParams).not.toContain(OTHER_SCHOOL_ID);
    const existingParams = paramsOfRecord(records[1]);
    expect(existingParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, ACTOR_ID, DATE]),
    );

    const attendanceInsert = inserts.find(
      (record) => record.table === staffAttendance,
    );
    expect(attendanceInsert?.values).toEqual({
      schoolId: SCHOOL_ID,
      userId: ACTOR_ID,
      date: DATE,
      status: "late",
      remarks: "Arrived at 9:15",
      recordedById: ACTOR_ID,
    });

    const auditInsert = inserts.find((record) => record.table === auditLogs);
    expect(auditInsert?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: ACTOR_ID,
      action: "staff_attendance.marked",
      entityType: "staff_attendance",
      entityId: ACTOR_ID,
      metadata: expect.objectContaining({
        staffUserId: ACTOR_ID,
        staffName: "Sara Staff",
        date: DATE,
        status: "late",
        markedOnBehalf: false,
      }),
    });
    expect(revalidatePath).toHaveBeenCalledWith("/staff-attendance");
  });

  it("prevents duplicate self attendance and handles unique violations", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("accounts"),
    );
    const duplicateContext = setupTransaction([
      [{ ...staffTarget, role: "accounts" }],
      [{ id: ATTENDANCE_ID }],
    ]);

    const duplicate = await markOwnStaffAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({ date: DATE, status: "present", remarks: "" }),
    );
    expect(duplicate.status).toBe("error");
    expect(duplicate.fieldErrors?.date).toBeTruthy();
    expect(duplicateContext.inserts).toHaveLength(0);

    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("accounts"),
    );
    setupTransaction([[{ ...staffTarget, role: "accounts" }], []], {
      insertError: { code: "23505" },
    });
    const uniqueError = await markOwnStaffAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({ date: DATE, status: "present", remarks: "" }),
    );
    expect(uniqueError.status).toBe("error");
    expect(uniqueError.message).toMatch(/already been recorded/);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("rejects self-marking when the actor is not an active staff account", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("teacher"),
    );
    const { inserts } = setupTransaction([[]]);

    const result = await markOwnStaffAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({ date: DATE, status: "present", remarks: "" }),
    );

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/not an active school staff account/);
    expect(inserts).toHaveLength(0);
  });

  it.each(["admin", "super_admin"] as const)(
    "lets %s mark attendance on behalf of another staff member",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(actorContext(role));
      const target = {
        id: STAFF_ID,
        name: "Omar Teacher",
        username: "omar.teacher",
        role: "class_teacher",
      };
      const { records, inserts } = setupTransaction([[target], []]);

      const result = await markStaffAttendanceAction(
        INITIAL_ACADEMIC_FORM_STATE,
        formData({
          userId: STAFF_ID,
          date: DATE,
          status: "present",
          remarks: "Cover class",
        }),
      );

      expect(result).toEqual({
        status: "success",
        message: `Attendance marked for Omar Teacher on ${DATE}.`,
      });
      expect(paramsOfRecord(records[0])).toEqual(
        expect.arrayContaining([STAFF_ID, SCHOOL_ID, true]),
      );
      expect(paramsOfRecord(records[0])).not.toContain(OTHER_SCHOOL_ID);
      const attendanceInsert = inserts.find(
        (record) => record.table === staffAttendance,
      );
      expect(attendanceInsert?.values).toMatchObject({
        schoolId: SCHOOL_ID,
        userId: STAFF_ID,
        date: DATE,
        status: "present",
        recordedById: ACTOR_ID,
      });
      const auditInsert = inserts.find((record) => record.table === auditLogs);
      expect(auditInsert?.values).toMatchObject({
        action: "staff_attendance.marked",
        entityId: STAFF_ID,
        metadata: expect.objectContaining({
          markedOnBehalf: true,
          staffName: "Omar Teacher",
        }),
      });
      expect(revalidatePath).toHaveBeenCalledWith("/staff-attendance");
    },
  );

  it.each(["admin", "super_admin"] as const)(
    "lets %s correct existing staff attendance and audits previous values",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(actorContext(role));
      const target = {
        id: STAFF_ID,
        name: "Omar Teacher",
        username: "omar.teacher",
        role: "teacher",
      };
      const { inserts, updates } = setupTransaction([
        [target],
        [
          {
            id: ATTENDANCE_ID,
            status: "present",
            remarks: null,
          },
        ],
      ]);

      const result = await markStaffAttendanceAction(
        INITIAL_ACADEMIC_FORM_STATE,
        formData({
          userId: STAFF_ID,
          date: DATE,
          status: "absent",
          remarks: "Unapproved leave",
        }),
      );

      expect(result).toEqual({
        status: "success",
        message: `Attendance corrected for Omar Teacher on ${DATE}.`,
      });
      expect(updates).toHaveLength(1);
      expect(updates[0]?.table).toBe(staffAttendance);
      expect(updates[0]?.values).toMatchObject({
        status: "absent",
        remarks: "Unapproved leave",
        recordedById: ACTOR_ID,
      });
      expect(paramsOf(updates[0]?.condition)).toEqual(
        expect.arrayContaining([ATTENDANCE_ID, SCHOOL_ID]),
      );
      const auditInsert = inserts.find((record) => record.table === auditLogs);
      expect(auditInsert?.values).toMatchObject({
        action: "staff_attendance.corrected",
        entityId: STAFF_ID,
        metadata: expect.objectContaining({
          previousStatus: "present",
          previousRemarks: null,
          status: "absent",
          remarks: "Unapproved leave",
        }),
      });
      expect(revalidatePath).toHaveBeenCalledWith("/staff-attendance");
    },
  );

  it("returns up to date without writing when admin submits unchanged data", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const target = {
      id: STAFF_ID,
      name: "Omar Teacher",
      username: "omar.teacher",
      role: "teacher",
    };
    const { inserts, updates } = setupTransaction([
      [target],
      [
        {
          id: ATTENDANCE_ID,
          status: "present",
          remarks: "On time",
        },
      ],
    ]);

    const result = await markStaffAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({
        userId: STAFF_ID,
        date: DATE,
        status: "present",
        remarks: "On time",
      }),
    );

    expect(result).toEqual({
      status: "success",
      message: "Omar Teacher's attendance is already up to date.",
    });
    expect(inserts).toHaveLength(0);
    expect(updates).toHaveLength(0);
    expect(revalidatePath).toHaveBeenCalledWith("/staff-attendance");
  });

  it("rejects cross-school or non-staff targets and handles unique violations", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const { inserts } = setupTransaction([[]]);
    const invalidTarget = await markStaffAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({
        userId: STAFF_ID,
        date: DATE,
        status: "present",
        remarks: "",
      }),
    );
    expect(invalidTarget.status).toBe("error");
    expect(invalidTarget.fieldErrors?.userId).toBeTruthy();
    expect(inserts).toHaveLength(0);

    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    setupTransaction([[staffTarget], []], { insertError: { code: "23505" } });
    const uniqueError = await markStaffAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({
        userId: STAFF_ID,
        date: DATE,
        status: "present",
        remarks: "",
      }),
    );
    expect(uniqueError.status).toBe("error");
    expect(uniqueError.fieldErrors?.date).toBeTruthy();
  });
});
