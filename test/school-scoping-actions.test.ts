import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import {
  deleteClassAction,
  createAcademicSessionAction,
} from "@/lib/academic/actions";
import {
  academicSessions,
  auditLogs,
  students,
  teachers,
  users,
} from "@/lib/db/schema";
import { createStudentAction, updateStudentStatusAction } from "@/lib/students/actions";
import { createTeacherAction } from "@/lib/teachers/actions";

const db = vi.hoisted(() => ({
  transaction: vi.fn(),
}));
const requireAcademicManager = vi.hoisted(() => vi.fn());
const requireStudentManager = vi.hoisted(() => vi.fn());
const requireTeacherManager = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/academic/access", () => ({
  requireAcademicManager,
  GUEST_READ_ONLY_MESSAGE: "Guest preview mode is read-only.",
}));
vi.mock("@/lib/students/access", () => ({
  requireStudentManager,
  STUDENT_GUEST_READ_ONLY_MESSAGE:
    "Guest preview mode is read-only. Student records cannot be changed.",
}));
vi.mock("@/lib/teachers/access", () => ({
  requireTeacherManager,
  TEACHER_GUEST_READ_ONLY_MESSAGE:
    "Guest preview mode is read-only. Teacher records cannot be changed.",
}));
vi.mock("@/lib/auth/password", () => ({
  hashPassword: vi.fn(async () => "password-hash"),
}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const SCHOOL_A = "00000000-0000-4000-8000-000000000001";
const SCHOOL_B = "00000000-0000-4000-8000-000000000002";
const CLASS_ID = "11111111-1111-4111-8111-111111111111";
const STUDENT_ID = "22222222-2222-4222-8222-222222222222";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(condition as Parameters<PgDialect["sqlToQuery"]>[0])
    .params;
}

function actor(schoolId = SCHOOL_A) {
  return {
    id: "admin-1",
    role: "admin" as const,
    schoolId,
    isGuest: false,
    scope: {
      schoolId,
      isSuperAdmin: false,
    },
  };
}

type InsertRecord = {
  table: unknown;
  values: Record<string, unknown>;
};

function createInsertTx(records: InsertRecord[]) {
  return {
    insert: vi.fn((table: unknown) => ({
      values: vi.fn((values: Record<string, unknown>) => {
        records.push({ table, values });
        return {
          returning: vi.fn(async () => [
            {
              id: "33333333-3333-4333-8333-333333333333",
              ...values,
            },
          ]),
        };
      }),
    })),
  };
}

function createSelectChain(
  conditions: unknown[],
  rows: unknown[] = [],
) {
  const terminal = {
    limit: vi.fn(async () => rows),
    orderBy: vi.fn(async () => rows),
    then: (resolve: (value: unknown[]) => void) => resolve(rows),
  };
  const chain = {
    from: vi.fn(() => chain),
    innerJoin: vi.fn(() => chain),
    leftJoin: vi.fn(() => chain),
    where: vi.fn((condition: unknown) => {
      conditions.push(condition);
      return terminal;
    }),
  };

  return chain;
}

function formData(values: Record<string, string>) {
  const data = new FormData();

  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }

  return data;
}

describe("school-scoped mutations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("writes the active school to academic records and audit logs", async () => {
    requireAcademicManager.mockResolvedValueOnce(actor(SCHOOL_B));
    const inserts: InsertRecord[] = [];
    const tx = createInsertTx(inserts);
    (db.transaction as unknown as Mock).mockImplementationOnce(
      async (callback: (transaction: unknown) => unknown) => callback(tx),
    );

    const state = await createAcademicSessionAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({
        name: "2026-2027",
        startDate: "2026-09-01",
        endDate: "2027-06-30",
      }),
    );

    expect(state.status).toBe("success");
    expect(
      inserts.find((record) => record.table === academicSessions)?.values,
    ).toMatchObject({
      schoolId: SCHOOL_B,
      name: "2026-2027",
    });
    expect(
      inserts.find((record) => record.table === auditLogs)?.values,
    ).toMatchObject({
      schoolId: SCHOOL_B,
      actorId: "admin-1",
      action: "academic_session.created",
    });
  });

  it("scopes student creation, identity checks, and audit logs to the active school", async () => {
    requireStudentManager.mockResolvedValueOnce(actor(SCHOOL_A));
    const conditions: unknown[] = [];
    const inserts: InsertRecord[] = [];
    const tx = {
      ...createInsertTx(inserts),
      select: vi.fn(() => createSelectChain(conditions, [])),
    };
    (db.transaction as unknown as Mock).mockImplementationOnce(
      async (callback: (transaction: unknown) => unknown) => callback(tx),
    );

    const state = await createStudentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({
        fullName: "Amina Khan",
        email: "amina@example.com",
        password: "Student123",
        confirmPassword: "Student123",
        admissionNumber: "",
        classId: "",
        sectionId: "",
        dateOfBirth: "2015-04-12",
        admissionDate: "2026-09-01",
        phone: "",
        address: "",
      }),
    );

    expect(state.status).toBe("success");
    expect(conditions.length).toBeGreaterThanOrEqual(2);
    for (const condition of conditions) {
      expect(paramsOf(condition)).toContain(SCHOOL_A);
    }
    expect(inserts.find((record) => record.table === users)?.values).toMatchObject({
      schoolId: SCHOOL_A,
      role: "student",
    });
    expect(
      inserts.find((record) => record.table === students)?.values,
    ).toMatchObject({
      schoolId: SCHOOL_A,
      admissionNumber: "ADM-2026-0001",
    });
    expect(
      inserts.find((record) => record.table === auditLogs)?.values,
    ).toMatchObject({
      schoolId: SCHOOL_A,
      action: "student.created",
    });
  });

  it("scopes teacher creation, identity checks, and audit logs to the active school", async () => {
    requireTeacherManager.mockResolvedValueOnce(actor(SCHOOL_B));
    const conditions: unknown[] = [];
    const inserts: InsertRecord[] = [];
    const tx = {
      ...createInsertTx(inserts),
      select: vi.fn(() => createSelectChain(conditions, [])),
    };
    (db.transaction as unknown as Mock).mockImplementationOnce(
      async (callback: (transaction: unknown) => unknown) => callback(tx),
    );

    const state = await createTeacherAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({
        fullName: "Sara Ahmed",
        email: "sara@example.com",
        password: "Teacher123",
        confirmPassword: "Teacher123",
        employeeId: "",
        phone: "",
        address: "",
        qualification: "",
        joiningDate: "2026-08-15",
      }),
    );

    expect(state.status).toBe("success");
    expect(conditions.length).toBeGreaterThanOrEqual(2);
    for (const condition of conditions) {
      expect(paramsOf(condition)).toContain(SCHOOL_B);
    }
    expect(inserts.find((record) => record.table === users)?.values).toMatchObject({
      schoolId: SCHOOL_B,
      role: "teacher",
    });
    expect(
      inserts.find((record) => record.table === teachers)?.values,
    ).toMatchObject({
      schoolId: SCHOOL_B,
      employeeId: "TCH-2026-0001",
    });
    expect(
      inserts.find((record) => record.table === auditLogs)?.values,
    ).toMatchObject({
      schoolId: SCHOOL_B,
      action: "teacher.created",
    });
  });

  it("cannot delete or update records owned by another school", async () => {
    requireAcademicManager.mockResolvedValueOnce(actor(SCHOOL_A));
    const classConditions: unknown[] = [];
    const deleteMock = vi.fn();
    const insertMock = vi.fn();
    const classTx = {
      select: vi.fn(() => createSelectChain(classConditions, [])),
      delete: deleteMock,
      insert: insertMock,
    };
    (db.transaction as unknown as Mock).mockImplementationOnce(
      async (callback: (transaction: unknown) => unknown) => callback(classTx),
    );

    const deleteResult = await deleteClassAction(CLASS_ID);

    expect(deleteResult).toEqual({
      status: "error",
      message: "The class no longer exists.",
    });
    expect(deleteMock).not.toHaveBeenCalled();
    expect(insertMock).not.toHaveBeenCalled();
    expect(paramsOf(classConditions[0])).toEqual(
      expect.arrayContaining([CLASS_ID, SCHOOL_A]),
    );

    requireStudentManager.mockResolvedValueOnce(actor(SCHOOL_A));
    const studentConditions: unknown[] = [];
    const updateMock = vi.fn();
    const studentTx = {
      select: vi.fn(() => createSelectChain(studentConditions, [])),
      update: updateMock,
      insert: insertMock,
    };
    (db.transaction as unknown as Mock).mockImplementationOnce(
      async (callback: (transaction: unknown) => unknown) => callback(studentTx),
    );

    const updateResult = await updateStudentStatusAction(
      STUDENT_ID,
      "graduated",
    );

    expect(updateResult).toEqual({
      status: "error",
      message: "The student no longer exists.",
    });
    expect(updateMock).not.toHaveBeenCalled();
    expect(paramsOf(studentConditions[0])).toEqual(
      expect.arrayContaining([STUDENT_ID, SCHOOL_A]),
    );
  });
});
