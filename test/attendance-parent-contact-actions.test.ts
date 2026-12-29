import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSchoolActionContext = vi.hoisted(() => vi.fn());
const dbTransaction = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/lib/schools/context", () => ({
  requireSchoolActionContext,
}));

vi.mock("@/lib/db", () => ({
  db: { transaction: dbTransaction },
}));

vi.mock("next/cache", () => ({
  revalidatePath,
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { PARENT_CONTACT_GUEST_READ_ONLY_MESSAGE } from "@/lib/attendance/access";
import { logParentContactAction } from "@/lib/attendance/parent-contact-actions";
import { PermissionDeniedError } from "@/lib/auth/permissions";
import {
  attendanceParentContacts,
  auditLogs,
} from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_USER_ID = "44444444-4444-4444-8444-444444444444";
const STUDENT_ID = "55555555-5555-4555-8555-555555555555";
const CLASS_ID = "66666666-6666-4666-8666-666666666666";
const SECTION_ID = "77777777-7777-4777-8777-777777777777";
const PARENT_ID = "88888888-8888-4888-8888-888888888888";
const ALERT_ID = "99999999-9999-4999-8999-999999999999";
const CONTACT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CONTACTED_AT = new Date("2026-09-14T10:00:00.000Z");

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

type SelectRecord = {
  conditions: unknown[];
  limitCalls: number[];
};

type InsertRecord = {
  table: unknown;
  values: unknown;
};

function setupDb(results: unknown[][]) {
  const queue = [...results];
  const selectRecords: SelectRecord[] = [];
  const inserts: InsertRecord[] = [];

  const select = vi.fn(() => {
    const record: SelectRecord = { conditions: [], limitCalls: [] };
    selectRecords.push(record);
    const rows = queue.shift() ?? [];

    const chain: Record<string, unknown> = {};
    chain.from = vi.fn(() => chain);
    chain.innerJoin = vi.fn(() => chain);
    chain.leftJoin = vi.fn(() => chain);
    chain.where = vi.fn((condition?: unknown) => {
      if (condition) {
        record.conditions.push(condition);
      }
      return chain;
    });
    chain.limit = vi.fn((limit: number) => {
      record.limitCalls.push(limit);
      return Promise.resolve(rows);
    });

    return chain;
  });

  const insert = vi.fn((table: unknown) => ({
    values: vi.fn((values: unknown) => {
      inserts.push({ table, values });

      if (table === attendanceParentContacts) {
        return {
          returning: vi.fn().mockResolvedValue([
            { id: CONTACT_ID, contactedAt: CONTACTED_AT },
          ]),
        };
      }

      return Promise.resolve([]);
    }),
  }));

  dbTransaction.mockImplementation(async (callback: (tx: unknown) => unknown) =>
    callback({ select, insert }),
  );

  return { selectRecords, inserts };
}

const studentRow = {
  id: STUDENT_ID,
  name: "Sara Khan",
  admissionNumber: "ADM-2026-0001",
  classId: CLASS_ID,
  sectionId: SECTION_ID,
};

const assignmentRow = { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" };

const parentLinkRow = {
  parentId: PARENT_ID,
  parentName: "Ayesha Khan",
  parentPhone: "+92 300 1234567",
};

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();

  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }

  return data;
}

function validForm(overrides: Record<string, string> = {}): FormData {
  return formData({
    studentId: STUDENT_ID,
    method: "call",
    note: "Parent answered and confirmed the absence.",
    ...overrides,
  });
}

describe("parent contact actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns guest read-only errors without touching the database", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("admin", true),
    );

    const result = await logParentContactAction(
      INITIAL_ACADEMIC_FORM_STATE,
      validForm(),
    );

    expect(result).toEqual({
      status: "error",
      message: PARENT_CONTACT_GUEST_READ_ONLY_MESSAGE,
    });
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it.each(["teacher", "accounts", "student", "parent"] as const)(
    "rejects roles without parent contact logging permission: %s",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(actorContext(role));

      await expect(
        logParentContactAction(INITIAL_ACADEMIC_FORM_STATE, validForm()),
      ).rejects.toBeInstanceOf(PermissionDeniedError);
      expect(dbTransaction).not.toHaveBeenCalled();
    },
  );

  it("validates student, method, and note before querying", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const invalidStudent = await logParentContactAction(
      INITIAL_ACADEMIC_FORM_STATE,
      validForm({ studentId: "not-a-uuid" }),
    );
    expect(invalidStudent.status).toBe("error");
    expect(invalidStudent.fieldErrors?.studentId).toBeTruthy();

    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const invalidMethod = await logParentContactAction(
      INITIAL_ACADEMIC_FORM_STATE,
      validForm({ method: "email" }),
    );
    expect(invalidMethod.status).toBe("error");
    expect(invalidMethod.fieldErrors?.method).toBeTruthy();

    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const blankNote = await logParentContactAction(
      INITIAL_ACADEMIC_FORM_STATE,
      validForm({ note: "   " }),
    );
    expect(blankNote.status).toBe("error");
    expect(blankNote.fieldErrors?.note).toBeTruthy();

    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("returns an error when the student is missing from the active school", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const { selectRecords, inserts } = setupDb([[]]);

    const result = await logParentContactAction(
      INITIAL_ACADEMIC_FORM_STATE,
      validForm(),
    );

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/not found in the active school/i);
    expect(selectRecords).toHaveLength(1);
    const params = selectRecords[0]!.conditions.flatMap(paramsOf);
    expect(params).toEqual(
      expect.arrayContaining([STUDENT_ID, SCHOOL_ID, "active"]),
    );
    expect(params).not.toContain(OTHER_SCHOOL_ID);
    expect(inserts).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("prevents class teachers from logging contact for students outside their assigned class", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("class_teacher"),
    );
    const { selectRecords, inserts } = setupDb([[studentRow], []]);

    const result = await logParentContactAction(
      INITIAL_ACADEMIC_FORM_STATE,
      validForm(),
    );

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/classes assigned to you/i);
    expect(selectRecords).toHaveLength(2);
    const assignmentParams = selectRecords[1]!.conditions.flatMap(paramsOf);
    expect(assignmentParams).toEqual(
      expect.arrayContaining([
        SCHOOL_ID,
        CLASS_ID,
        SECTION_ID,
        ACTOR_ID,
      ]),
    );
    expect(assignmentParams).not.toContain(OTHER_SCHOOL_ID);
    expect(inserts).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("lets a class teacher log contact for an assigned student and linked alert", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("class_teacher"),
    );
    const { selectRecords, inserts } = setupDb([
      [studentRow],
      [assignmentRow],
      [{ id: ALERT_ID, recipientUserId: ACTOR_ID }],
      [parentLinkRow],
    ]);

    const result = await logParentContactAction(
      INITIAL_ACADEMIC_FORM_STATE,
      validForm({ alertId: ALERT_ID, method: "call" }),
    );

    expect(result).toEqual({
      status: "success",
      message: "Parent contact logged.",
    });
    expect(selectRecords).toHaveLength(4);
    const alertParams = selectRecords[2]!.conditions.flatMap(paramsOf);
    expect(alertParams).toEqual(
      expect.arrayContaining([ALERT_ID, SCHOOL_ID, STUDENT_ID]),
    );
    expect(alertParams).not.toContain(OTHER_SCHOOL_ID);
    const parentParams = selectRecords[3]!.conditions.flatMap(paramsOf);
    expect(parentParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID]),
    );
    expect(parentParams).not.toContain(OTHER_SCHOOL_ID);

    expect(inserts).toHaveLength(2);
    expect(inserts[0]?.table).toBe(attendanceParentContacts);
    expect(inserts[0]?.values).toEqual({
      schoolId: SCHOOL_ID,
      studentId: STUDENT_ID,
      parentId: PARENT_ID,
      alertId: ALERT_ID,
      method: "call",
      note: "Parent answered and confirmed the absence.",
      recordedById: ACTOR_ID,
    });
    expect(inserts[1]?.table).toBe(auditLogs);
    expect(inserts[1]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: ACTOR_ID,
      action: "attendance.parent_contact.logged",
      entityType: "attendance_parent_contact",
      entityId: CONTACT_ID,
      metadata: {
        contactId: CONTACT_ID,
        studentId: STUDENT_ID,
        studentName: "Sara Khan",
        admissionNumber: "ADM-2026-0001",
        parentId: PARENT_ID,
        parentName: "Ayesha Khan",
        parentPhone: "+92 300 1234567",
        alertId: ALERT_ID,
        method: "call",
        note: "Parent answered and confirmed the absence.",
        contactedAt: "2026-09-14T10:00:00.000Z",
      },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/attendance-follow-up");
    expect(revalidatePath).toHaveBeenCalledWith("/attendance-reports");
    expect(revalidatePath).toHaveBeenCalledWith("/teacher");
    expect(revalidatePath).toHaveBeenCalledWith("/admin");
  });

  it.each(["admin", "super_admin"] as const)(
    "lets %s log contact for any student and override alert ownership",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(actorContext(role));
      const { selectRecords, inserts } = setupDb([
        [studentRow],
        [{ id: ALERT_ID, recipientUserId: OTHER_USER_ID }],
        [parentLinkRow],
      ]);

      const result = await logParentContactAction(
        INITIAL_ACADEMIC_FORM_STATE,
        validForm({ alertId: ALERT_ID }),
      );

      expect(result.status).toBe("success");
      expect(selectRecords).toHaveLength(3);
      expect(inserts).toHaveLength(2);
      expect(inserts[0]?.values).toMatchObject({
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        parentId: PARENT_ID,
        alertId: ALERT_ID,
        recordedById: ACTOR_ID,
      });
      expect(inserts[1]?.values).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "attendance.parent_contact.logged",
        entityId: CONTACT_ID,
        metadata: expect.objectContaining({
          alertId: ALERT_ID,
          studentId: STUDENT_ID,
        }),
      });
    },
  );

  it("logs contact with a null parent link and alert when none are supplied", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const { inserts } = setupDb([[studentRow], []]);

    const result = await logParentContactAction(
      INITIAL_ACADEMIC_FORM_STATE,
      validForm({ method: "meeting" }),
    );

    expect(result.status).toBe("success");
    expect(inserts[0]?.values).toMatchObject({
      parentId: null,
      alertId: null,
      method: "meeting",
    });
    expect(inserts[1]?.values).toMatchObject({
      metadata: expect.objectContaining({
        parentId: null,
        parentName: null,
        parentPhone: null,
        alertId: null,
      }),
    });
  });

  it("rejects an alert that does not belong to the student or active school", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const { inserts } = setupDb([[studentRow], []]);

    const result = await logParentContactAction(
      INITIAL_ACADEMIC_FORM_STATE,
      validForm({ alertId: ALERT_ID }),
    );

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/absence alert was not found/i);
    expect(inserts).toHaveLength(0);
  });

  it("prevents class teachers from using another teacher's alert", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("class_teacher"),
    );
    const { inserts } = setupDb([
      [studentRow],
      [assignmentRow],
      [{ id: ALERT_ID, recipientUserId: OTHER_USER_ID }],
    ]);

    const result = await logParentContactAction(
      INITIAL_ACADEMIC_FORM_STATE,
      validForm({ alertId: ALERT_ID }),
    );

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/alerts assigned to you/i);
    expect(inserts).toHaveLength(0);
  });

  it("returns a generic error when the contact insert fails", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    dbTransaction.mockImplementationOnce(async (callback: (tx: unknown) => unknown) =>
      callback({
        select: vi.fn(() => {
          const chain: Record<string, unknown> = {};
          chain.from = vi.fn(() => chain);
          chain.innerJoin = vi.fn(() => chain);
          chain.where = vi.fn(() => chain);
          chain.limit = vi
            .fn()
            .mockResolvedValueOnce([studentRow])
            .mockResolvedValueOnce([]);
          return chain;
        }),
        insert: vi.fn(() => {
          throw new Error("insert failed");
        }),
      }),
    );

    const result = await logParentContactAction(
      INITIAL_ACADEMIC_FORM_STATE,
      validForm(),
    );

    expect(result).toEqual({
      status: "error",
      message: "Unable to log the parent contact. Please try again.",
    });
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
