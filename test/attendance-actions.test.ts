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
import { ATTENDANCE_GUEST_READ_ONLY_MESSAGE } from "@/lib/attendance/access";
import { PermissionDeniedError } from "@/lib/auth/permissions";
import { markStudentAttendanceAction } from "@/lib/attendance/actions";
import {
  attendanceAlerts,
  auditLogs,
  studentAttendance,
} from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const CLASS_ID = "44444444-4444-4444-8444-444444444444";
const SECTION_ID = "55555555-5555-4555-8555-555555555555";
const STUDENT_ID = "66666666-6666-4666-8666-666666666666";
const SECOND_STUDENT_ID = "77777777-7777-4777-8777-777777777777";
const ATTENDANCE_ID = "88888888-8888-4888-8888-888888888888";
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
  options: { insertError?: unknown; alertConflict?: boolean } = {},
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
    chain.innerJoin = vi.fn(
      (_table: unknown, condition?: unknown) => {
        if (condition) {
          record.conditions.push(condition);
        }
        return chain;
      },
    );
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

      if (table === attendanceAlerts) {
        return {
          onConflictDoNothing: vi.fn(() => ({
            returning: vi
              .fn()
              .mockResolvedValue(
                options.alertConflict ? [] : [{ id: "alert-1" }],
              ),
          })),
        };
      }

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

function attendanceForm(
  entries: Array<{
    studentId: string;
    status: string;
    remarks?: string | null;
  }> = [{ studentId: STUDENT_ID, status: "present" }],
  overrides: Record<string, string> = {},
) {
  return formData({
    classId: CLASS_ID,
    sectionId: SECTION_ID,
    date: DATE,
    entries: JSON.stringify(
      entries.map((entry) => ({
        studentId: entry.studentId,
        status: entry.status,
        remarks: entry.remarks ?? null,
      })),
    ),
    ...overrides,
  });
}

function setupTransaction(
  selectResults: unknown[][],
  options: { insertError?: unknown; alertConflict?: boolean } = {},
) {
  const context = createTx(selectResults, options);
  dbTransaction.mockImplementation(async (callback) => callback(context.tx));
  return context;
}

const classRow = { id: CLASS_ID };
const sectionRow = { id: SECTION_ID, classId: CLASS_ID };
const assignmentRow = { id: "assignment-1" };
const studentRows = [
  {
    id: STUDENT_ID,
    name: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
  },
  {
    id: SECOND_STUDENT_ID,
    name: "Omar Khan",
    admissionNumber: "ADM-2026-0002",
  },
];

describe("student attendance actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the guest read-only message without touching the database", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("admin", true),
    );

    const result = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      attendanceForm(),
    );

    expect(result).toMatchObject({
      status: "error",
      message: ATTENDANCE_GUEST_READ_ONLY_MESSAGE,
    });
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("rejects roles that cannot mark attendance", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("teacher"),
    );

    await expect(
      markStudentAttendanceAction(
        INITIAL_ACADEMIC_FORM_STATE,
        attendanceForm(),
      ),
    ).rejects.toBeInstanceOf(PermissionDeniedError);
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("validates class, section, date, and entries before opening a transaction", async () => {
    requireSchoolActionContext.mockResolvedValue(actorContext("admin"));

    const invalid = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({
        classId: "bad-class",
        sectionId: "bad-section",
        date: "2026-02-30",
        entries: "[]",
      }),
    );

    expect(invalid.status).toBe("error");
    expect(invalid.fieldErrors?.classId).toBeTruthy();
    expect(invalid.fieldErrors?.sectionId).toBeTruthy();
    expect(invalid.fieldErrors?.date).toBeTruthy();
    expect(invalid.fieldErrors?.entries).toBeTruthy();

    const duplicateEntries = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      attendanceForm([
        { studentId: STUDENT_ID, status: "present" },
        { studentId: STUDENT_ID, status: "absent" },
      ]),
    );

    expect(duplicateEntries.status).toBe("error");
    expect(dbTransaction).not.toHaveBeenCalled();

    const malformed = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      attendanceForm([], { entries: "not-json" }),
    );

    expect(malformed.status).toBe("error");
    expect(malformed.fieldErrors?.entries).toBeTruthy();
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("blocks class teachers from marking unassigned classes or sections", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("class_teacher"),
    );
    const { records, inserts } = setupTransaction([
      [classRow],
      [sectionRow],
      [],
    ]);

    const result = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      attendanceForm(),
    );

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/only mark attendance for classes/);
    expect(result.fieldErrors?.sectionId).toBeTruthy();
    expect(records).toHaveLength(3);
    const assignmentParams = paramsOfRecord(records[2]);
    expect(assignmentParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, CLASS_ID, SECTION_ID, ACTOR_ID]),
    );
    expect(assignmentParams).not.toContain(OTHER_SCHOOL_ID);
    expect(inserts).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("marks attendance for an assigned class teacher and records audit logs", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("class_teacher"),
    );
    const { records, inserts, updates } = setupTransaction([
      [classRow],
      [sectionRow],
      [assignmentRow],
      studentRows,
      [],
    ]);

    const result = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      attendanceForm([
        { studentId: STUDENT_ID, status: "present" },
        {
          studentId: SECOND_STUDENT_ID,
          status: "absent",
          remarks: "Sick leave",
        },
      ]),
    );

    expect(result).toEqual({
      status: "success",
      message: "Attendance marked for 2 students.",
    });

    const classParams = paramsOfRecord(records[0]);
    expect(classParams).toEqual(expect.arrayContaining([SCHOOL_ID, CLASS_ID]));
    expect(classParams).not.toContain(OTHER_SCHOOL_ID);

    const sectionParams = paramsOfRecord(records[1]);
    expect(sectionParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, SECTION_ID]),
    );

    const studentParams = paramsOfRecord(records[3]);
    expect(studentParams).toEqual(
      expect.arrayContaining([
        SCHOOL_ID,
        CLASS_ID,
        SECTION_ID,
        "active",
        STUDENT_ID,
        SECOND_STUDENT_ID,
      ]),
    );
    expect(studentParams).not.toContain(OTHER_SCHOOL_ID);

    const existingParams = paramsOfRecord(records[4]);
    expect(existingParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, DATE, STUDENT_ID, SECOND_STUDENT_ID]),
    );

    expect(updates).toHaveLength(0);

    const attendanceInsert = inserts.find(
      (record) => record.table === studentAttendance,
    );
    expect(attendanceInsert?.values).toEqual([
      {
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        classId: CLASS_ID,
        sectionId: SECTION_ID,
        date: DATE,
        status: "present",
        remarks: null,
        recordedById: ACTOR_ID,
      },
      {
        schoolId: SCHOOL_ID,
        studentId: SECOND_STUDENT_ID,
        classId: CLASS_ID,
        sectionId: SECTION_ID,
        date: DATE,
        status: "absent",
        remarks: "Sick leave",
        recordedById: ACTOR_ID,
      },
    ]);

    const auditInsert = inserts.find((record) => record.table === auditLogs);
    expect(auditInsert?.values).toHaveLength(2);
    expect(auditInsert?.values).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          schoolId: SCHOOL_ID,
          actorId: ACTOR_ID,
          action: "attendance.marked",
          entityType: "student_attendance",
          entityId: STUDENT_ID,
          metadata: expect.objectContaining({
            studentName: "Sara Khan",
            admissionNumber: "ADM-2026-0001",
            status: "present",
            date: DATE,
          }),
        }),
        expect.objectContaining({
          schoolId: SCHOOL_ID,
          actorId: ACTOR_ID,
          action: "attendance.marked",
          entityId: SECOND_STUDENT_ID,
          metadata: expect.objectContaining({
            studentName: "Omar Khan",
            status: "absent",
            remarks: "Sick leave",
          }),
        }),
      ]),
    );

    expect(revalidatePath).toHaveBeenCalledWith("/lists/attendances");
    expect(revalidatePath).toHaveBeenCalledWith("/attendances");
  });

  it("prevents class teachers from overwriting recorded attendance", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      actorContext("class_teacher"),
    );
    const { inserts, updates } = setupTransaction([
      [classRow],
      [sectionRow],
      [assignmentRow],
      [studentRows[0]],
      [
        {
          id: ATTENDANCE_ID,
          studentId: STUDENT_ID,
          status: "present",
          remarks: null,
        },
      ],
    ]);

    const result = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      attendanceForm([{ studentId: STUDENT_ID, status: "absent" }]),
    );

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/already been recorded/);
    expect(result.fieldErrors?.date).toBeTruthy();
    expect(inserts).toHaveLength(0);
    expect(updates).toHaveLength(0);
  });

  it.each(["admin", "super_admin"] as const)(
    "lets %s mark attendance for any class and section without an assignment",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(actorContext(role));
      const { records, inserts } = setupTransaction([
        [classRow],
        [sectionRow],
        [studentRows[0]],
        [],
      ]);

      const result = await markStudentAttendanceAction(
        INITIAL_ACADEMIC_FORM_STATE,
        attendanceForm([{ studentId: STUDENT_ID, status: "present" }]),
      );

      expect(result).toEqual({
        status: "success",
        message: "Attendance marked for 1 student.",
      });
      expect(records).toHaveLength(4);
      expect(records[0]?.conditions.flatMap(paramsOf)).toEqual(
        expect.arrayContaining([SCHOOL_ID, CLASS_ID]),
      );
      expect(records[1]?.conditions.flatMap(paramsOf)).toEqual(
        expect.arrayContaining([SCHOOL_ID, SECTION_ID]),
      );
      expect(records[2]?.conditions.flatMap(paramsOf)).toEqual(
        expect.arrayContaining([
          SCHOOL_ID,
          CLASS_ID,
          SECTION_ID,
          "active",
          STUDENT_ID,
        ]),
      );
      expect(records[3]?.conditions.flatMap(paramsOf)).toEqual(
        expect.arrayContaining([SCHOOL_ID, DATE, STUDENT_ID]),
      );
      const attendanceInsert = inserts.find(
        (record) => record.table === studentAttendance,
      );
      expect(attendanceInsert?.values).toEqual([
        expect.objectContaining({
          schoolId: SCHOOL_ID,
          studentId: STUDENT_ID,
          status: "present",
          recordedById: ACTOR_ID,
        }),
      ]);
    },
  );

  it.each(["admin", "super_admin"] as const)(
    "lets %s correct existing attendance and audits previous values",
    async (role) => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext(role));
    const { records, inserts, updates } = setupTransaction([
      [classRow],
      [sectionRow],
      [studentRows[0]],
      [
        {
          id: ATTENDANCE_ID,
          studentId: STUDENT_ID,
          status: "present",
          remarks: "On time",
        },
      ],
    ]);

    const result = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      attendanceForm([
        { studentId: STUDENT_ID, status: "absent", remarks: "Sick" },
      ]),
    );

    expect(result).toEqual({
      status: "success",
      message: "Attendance corrected for 1 student.",
    });

    // Administrators do not need a class teacher assignment; the extra select
    // is the absence-alert evaluation for the corrected absent student.
    expect(records).toHaveLength(5);
    expect(paramsOfRecord(records[4])).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID]),
    );
    expect(updates).toHaveLength(1);
    expect(updates[0]?.table).toBe(studentAttendance);
    expect(updates[0]?.values).toMatchObject({
      status: "absent",
      remarks: "Sick",
      classId: CLASS_ID,
      sectionId: SECTION_ID,
      recordedById: ACTOR_ID,
    });
    expect(updates[0]?.values.updatedAt).toBeInstanceOf(Date);
    const updateParams = paramsOf(updates[0]?.condition);
    expect(updateParams).toEqual(
      expect.arrayContaining([ATTENDANCE_ID, SCHOOL_ID]),
    );

    expect(inserts).toHaveLength(1);
    expect(inserts[0]?.table).toBe(auditLogs);
    expect(inserts[0]?.values).toEqual([
      expect.objectContaining({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "attendance.corrected",
        entityType: "student_attendance",
        entityId: STUDENT_ID,
        metadata: expect.objectContaining({
          previousStatus: "present",
          previousRemarks: "On time",
          status: "absent",
          remarks: "Sick",
        }),
      }),
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/lists/attendances");
    },
  );

  it("lets admins create and correct entries together in one save", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const { inserts, updates } = setupTransaction([
      [classRow],
      [sectionRow],
      studentRows,
      [
        {
          id: ATTENDANCE_ID,
          studentId: STUDENT_ID,
          status: "present",
          remarks: null,
        },
      ],
    ]);

    const result = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      attendanceForm([
        { studentId: STUDENT_ID, status: "late", remarks: "Arrived late" },
        { studentId: SECOND_STUDENT_ID, status: "present" },
      ]),
    );

    expect(result).toEqual({
      status: "success",
      message: "Attendance saved: 1 student marked and 1 student corrected.",
    });
    expect(updates).toHaveLength(1);
    const attendanceInsert = inserts.find(
      (record) => record.table === studentAttendance,
    );
    expect(attendanceInsert?.values).toHaveLength(1);
    expect(attendanceInsert?.values).toEqual([
      expect.objectContaining({
        studentId: SECOND_STUDENT_ID,
        status: "present",
        recordedById: ACTOR_ID,
      }),
    ]);
    const auditInsert = inserts.find((record) => record.table === auditLogs);
    expect(auditInsert?.values).toHaveLength(2);
    expect(
      (auditInsert?.values as Array<Record<string, unknown>>).map(
        (row) => row.action,
      ),
    ).toEqual(
      expect.arrayContaining([
        "attendance.marked",
        "attendance.corrected",
      ]),
    );
  });

  it("rejects classes, sections, and students outside the active school scope", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    setupTransaction([[]]);

    const badClass = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      attendanceForm(),
    );

    expect(badClass.status).toBe("error");
    expect(badClass.fieldErrors?.classId).toBeTruthy();

    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const { records, inserts } = setupTransaction([
      [classRow],
      [sectionRow],
      [],
    ]);

    const badStudent = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      attendanceForm(),
    );

    expect(badStudent.status).toBe("error");
    expect(badStudent.fieldErrors?.entries).toBeTruthy();
    expect(records).toHaveLength(3);
    expect(paramsOfRecord(records[2])).toContain(SCHOOL_ID);
    expect(inserts).toHaveLength(0);
  });

  it("evaluates absence alerts in the same transaction after saving an absent student", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    const alertStudent = {
      id: STUDENT_ID,
      name: "Sara Khan",
      admissionNumber: "ADM-2026-0001",
      classId: CLASS_ID,
      sectionId: SECTION_ID,
    };
    const { inserts } = setupTransaction([
      [classRow],
      [sectionRow],
      [studentRows[0]],
      [],
      [alertStudent],
      [{ userId: "99999999-9999-4999-8999-999999999999", name: "Class Teacher" }],
      [
        {
          workingDays: [
            "monday",
            "tuesday",
            "wednesday",
            "thursday",
            "friday",
          ],
        },
      ],
      [],
      [
        { date: "2026-09-11", status: "absent" },
        { date: DATE, status: "absent" },
      ],
    ]);

    const result = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      attendanceForm([{ studentId: STUDENT_ID, status: "absent" }]),
    );

    expect(result).toEqual({
      status: "success",
      message: "Attendance marked for 1 student.",
    });
    const alertInsert = inserts.find(
      (record) => record.table === attendanceAlerts,
    );
    expect(alertInsert?.values).toEqual(
      expect.objectContaining({
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        recipientUserId: "99999999-9999-4999-8999-999999999999",
        classId: CLASS_ID,
        sectionId: SECTION_ID,
        rule: "consecutive",
        month: "2026-09",
        threshold: 2,
        absenceCount: 2,
        triggerDate: DATE,
      }),
    );
    const alertAudit = inserts
      .filter((record) => record.table === auditLogs)
      .flatMap((record) =>
        Array.isArray(record.values) ? record.values : [record.values],
      )
      .find(
        (entry) =>
          (entry as { action?: string }).action ===
          "attendance.absence_alert.created",
      ) as Record<string, unknown> | undefined;
    expect(alertAudit).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: ACTOR_ID,
      entityType: "attendance_alert",
      entityId: "alert-1",
      metadata: expect.objectContaining({
        rule: "consecutive",
        threshold: 2,
        absenceCount: 2,
        triggerDate: DATE,
      }),
    });
    expect(revalidatePath).toHaveBeenCalledWith("/teacher");
  });

  it("handles unique attendance violations as duplicate prevention", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(actorContext("admin"));
    setupTransaction(
      [[classRow], [sectionRow], [studentRows[0]], []],
      { insertError: { code: "23505" } },
    );

    const result = await markStudentAttendanceAction(
      INITIAL_ACADEMIC_FORM_STATE,
      attendanceForm([{ studentId: STUDENT_ID, status: "present" }]),
    );

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/already been recorded/);
    expect(result.fieldErrors?.date).toBeTruthy();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
