import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSchoolActionContext = vi.hoisted(() => vi.fn());
const dbSelect = vi.hoisted(() => vi.fn());
const dbUpdate = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/lib/schools/context", () => ({
  requireSchoolActionContext,
}));

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect, update: dbUpdate },
}));

vi.mock("next/cache", () => ({
  revalidatePath,
}));

import { ATTENDANCE_ALERT_GUEST_READ_ONLY_MESSAGE } from "@/lib/attendance/access";
import { setAttendanceAlertReadStateAction } from "@/lib/attendance/alert-actions";
import { PermissionDeniedError } from "@/lib/auth/permissions";
import { attendanceAlerts } from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_USER_ID = "44444444-4444-4444-8444-444444444444";
const ALERT_ID = "55555555-5555-4555-8555-555555555555";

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

type UpdateRecord = {
  table: unknown;
  values: Record<string, unknown>;
  condition: unknown;
};

function setupSelects(results: unknown[][]) {
  const queue = [...results];
  const conditions: unknown[] = [];

  dbSelect.mockImplementation(() => {
    const rows = queue.shift() ?? [];

    const chain: Record<string, unknown> = {};
    chain.from = vi.fn(() => chain);
    chain.where = vi.fn((condition?: unknown) => {
      if (condition) {
        conditions.push(condition);
      }
      return chain;
    });
    chain.limit = vi.fn().mockResolvedValue(rows);

    return chain;
  });

  return conditions;
}

function setupUpdates() {
  const records: UpdateRecord[] = [];

  dbUpdate.mockImplementation((table: unknown) => ({
    set: vi.fn((values: Record<string, unknown>) => ({
      where: vi.fn((condition: unknown) => {
        records.push({ table, values, condition });
        return Promise.resolve([]);
      }),
    })),
  }));

  return records;
}

describe("attendance alert actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns guest read-only errors without touching the database", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("admin", true),
    );

    const result = await setAttendanceAlertReadStateAction({
      alertId: ALERT_ID,
      read: true,
    });

    expect(result).toEqual({
      status: "error",
      message: ATTENDANCE_ALERT_GUEST_READ_ONLY_MESSAGE,
    });
    expect(dbSelect).not.toHaveBeenCalled();
    expect(dbUpdate).not.toHaveBeenCalled();
  });

  it.each(["teacher", "accounts", "student", "parent"] as const)(
    "rejects roles without absence alert permission: %s",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(actorContext(role));

      await expect(
        setAttendanceAlertReadStateAction({
          alertId: ALERT_ID,
          read: true,
        }),
      ).rejects.toBeInstanceOf(PermissionDeniedError);
      expect(dbSelect).not.toHaveBeenCalled();
    },
  );

  it("validates alert ids and read state before querying", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));

    const invalidId = await setAttendanceAlertReadStateAction({
      alertId: "not-a-uuid",
      read: true,
    });
    expect(invalidId.status).toBe("error");
    expect(invalidId.message).toMatch(/valid absence alert/i);

    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const invalidRead = await setAttendanceAlertReadStateAction({
      alertId: ALERT_ID,
      read: "yes" as unknown as boolean,
    });
    expect(invalidRead.status).toBe("error");
    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("returns an error when the alert is missing from the active school", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const conditions = setupSelects([[]]);

    const result = await setAttendanceAlertReadStateAction({
      alertId: ALERT_ID,
      read: true,
    });

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/not found in the active school/i);
    const params = conditions.flatMap(paramsOf);
    expect(params).toEqual(expect.arrayContaining([ALERT_ID, SCHOOL_ID]));
    expect(params).not.toContain(OTHER_SCHOOL_ID);
    expect(dbUpdate).not.toHaveBeenCalled();
  });

  it("prevents class teachers from updating another teacher's alert", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("class_teacher"),
    );
    setupSelects([[{ id: ALERT_ID, recipientUserId: OTHER_USER_ID }]]);
    const updates = setupUpdates();

    const result = await setAttendanceAlertReadStateAction({
      alertId: ALERT_ID,
      read: true,
    });

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/only update absence alerts assigned to you/i);
    expect(updates).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("lets a class teacher mark their own alert read and unread", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("class_teacher"),
    );
    setupSelects([[{ id: ALERT_ID, recipientUserId: ACTOR_ID }]]);
    const readUpdates = setupUpdates();

    const readResult = await setAttendanceAlertReadStateAction({
      alertId: ALERT_ID,
      read: true,
    });

    expect(readResult).toEqual({
      status: "success",
      message: "Absence alert marked as read.",
    });
    expect(readUpdates).toHaveLength(1);
    expect(readUpdates[0]?.table).toBe(attendanceAlerts);
    expect(readUpdates[0]?.values).toMatchObject({
      readAt: expect.any(Date),
      updatedAt: expect.any(Date),
    });
    expect(paramsOf(readUpdates[0]?.condition)).toEqual(
      expect.arrayContaining([ALERT_ID, SCHOOL_ID]),
    );
    expect(revalidatePath).toHaveBeenCalledWith("/teacher");
    expect(revalidatePath).toHaveBeenCalledWith("/admin");
    expect(revalidatePath).toHaveBeenCalledWith("/attendance-follow-up");

    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("class_teacher"),
    );
    setupSelects([[{ id: ALERT_ID, recipientUserId: ACTOR_ID }]]);
    const unreadUpdates = setupUpdates();

    const unreadResult = await setAttendanceAlertReadStateAction({
      alertId: ALERT_ID,
      read: false,
    });

    expect(unreadResult).toEqual({
      status: "success",
      message: "Absence alert marked as unread.",
    });
    expect(unreadUpdates[0]?.values).toMatchObject({
      readAt: null,
      updatedAt: expect.any(Date),
    });
  });

  it.each(["admin", "super_admin"] as const)(
    "lets %s update any alert in the active school",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(actorContext(role));
      setupSelects([[{ id: ALERT_ID, recipientUserId: OTHER_USER_ID }]]);
      const updates = setupUpdates();

      const result = await setAttendanceAlertReadStateAction({
        alertId: ALERT_ID,
        read: true,
      });

      expect(result.status).toBe("success");
      expect(updates).toHaveLength(1);
      expect(updates[0]?.table).toBe(attendanceAlerts);
      expect(paramsOf(updates[0]?.condition)).toEqual(
        expect.arrayContaining([ALERT_ID, SCHOOL_ID]),
      );
    },
  );
});
