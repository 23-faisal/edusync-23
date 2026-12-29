import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const dbTransaction = vi.hoisted(() => vi.fn());
const requireExamManager = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { transaction: dbTransaction },
}));
vi.mock("@/lib/exams/access", () => ({
  requireExamManager,
  EXAM_GUEST_READ_ONLY_MESSAGE:
    "Guest preview mode is read-only. Sign in as an administrator to change examinations.",
}));
vi.mock("next/cache", () => ({
  revalidatePath,
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { PermissionDeniedError } from "@/lib/auth/permissions";
import { auditLogs, examSchedules, exams } from "@/lib/db/schema";
import {
  createExamAction,
  createExamScheduleAction,
  deleteExamAction,
  deleteExamScheduleAction,
  updateExamAction,
  updateExamScheduleAction,
} from "@/lib/exams/actions";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const SESSION_ID = "44444444-4444-4444-8444-444444444444";
const EXAM_ID = "55555555-5555-4555-8555-555555555555";
const OTHER_EXAM_ID = "66666666-6666-4666-8666-666666666666";
const CLASS_ID = "77777777-7777-4777-8777-777777777777";
const SUBJECT_ID = "88888888-8888-4888-8888-888888888888";
const SCHEDULE_ID = "99999999-9999-4999-8999-999999999999";
const CREATED_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

type SelectRecord = { rows: unknown[]; conditions: unknown[] };
type WriteRecord = { table: unknown; values?: Record<string, unknown> };

function createTx(
  selectResults: unknown[][],
  options: { uniqueViolation?: boolean } = {},
) {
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
    chain.innerJoin = vi.fn((_table: unknown, condition?: unknown) => {
      if (condition) {
        record.conditions.push(condition);
      }
      return chain;
    });
    chain.where = vi.fn((condition?: unknown) => {
      if (condition) {
        record.conditions.push(condition);
      }
      return chain;
    });
    chain.limit = vi.fn(() => resolved);
    chain.orderBy = vi.fn(() => resolved);
    chain.then = resolved.then.bind(resolved);

    return chain;
  });

  const insert = vi.fn((table: unknown) => ({
    values: vi.fn((values: Record<string, unknown>) => {
      if (options.uniqueViolation) {
        throw Object.assign(new Error("duplicate"), { code: "23505" });
      }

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

function examForm(overrides: Record<string, string> = {}) {
  return formData({
    academicSessionId: SESSION_ID,
    name: "Midterm Examination",
    description: "Term assessment",
    startDate: "2026-10-05",
    endDate: "2026-10-15",
    status: "scheduled",
    ...overrides,
  });
}

function scheduleForm(overrides: Record<string, string> = {}) {
  return formData({
    examId: EXAM_ID,
    classId: CLASS_ID,
    subjectId: SUBJECT_ID,
    examDate: "2026-10-06",
    startTime: "09:30",
    durationMinutes: "90",
    room: "Hall A",
    maxMarks: "100",
    passingMarks: "33",
    ...overrides,
  });
}

function examRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: EXAM_ID,
    schoolId: SCHOOL_ID,
    academicSessionId: SESSION_ID,
    name: "Midterm Examination",
    description: "Term assessment",
    startDate: "2026-10-05",
    endDate: "2026-10-15",
    status: "scheduled",
    ...overrides,
  };
}

function scheduleRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: SCHEDULE_ID,
    schoolId: SCHOOL_ID,
    examId: EXAM_ID,
    classId: CLASS_ID,
    subjectId: SUBJECT_ID,
    examDate: "2026-10-06",
    startTime: "09:30:00",
    durationMinutes: 90,
    room: "Hall A",
    maxMarks: 100,
    passingMarks: 33,
    ...overrides,
  };
}

function classRow(overrides: Record<string, unknown> = {}) {
  return {
    id: CLASS_ID,
    name: "Grade 6",
    academicSessionId: SESSION_ID,
    ...overrides,
  };
}

function subjectRow(overrides: Record<string, unknown> = {}) {
  return {
    id: SUBJECT_ID,
    name: "Mathematics",
    code: "MATH",
    ...overrides,
  };
}

function mockTransaction(transaction: ReturnType<typeof createTx>) {
  (dbTransaction as unknown as Mock).mockImplementationOnce(
    async (callback: (transaction: unknown) => unknown) =>
      callback(transaction.tx),
  );
}

describe("exam actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createExamAction", () => {
    it("creates an exam in the active school and logs an audit entry", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[{ id: SESSION_ID }], []]);
      mockTransaction(transaction);

      const state = await createExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm({ name: "  Midterm Examination  " }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Examination created.",
      });
      expect(transaction.selects).toHaveLength(2);
      for (const select of transaction.selects) {
        expect(paramsOfSelect(select)).toContain(SCHOOL_ID);
        expect(paramsOfSelect(select)).not.toContain(OTHER_SCHOOL_ID);
      }
      expect(paramsOfSelect(transaction.selects[0])).toEqual(
        expect.arrayContaining([SESSION_ID, SCHOOL_ID]),
      );
      expect(paramsOfSelect(transaction.selects[1])).toEqual(
        expect.arrayContaining([SCHOOL_ID, SESSION_ID, "Midterm Examination"]),
      );

      expect(
        transaction.inserts.find((record) => record.table === exams)?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        academicSessionId: SESSION_ID,
        name: "Midterm Examination",
        description: "Term assessment",
        startDate: "2026-10-05",
        endDate: "2026-10-15",
        status: "scheduled",
      });

      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "exam.created",
        entityType: "exam",
        entityId: CREATED_ID,
        metadata: {
          name: "Midterm Examination",
          academicSessionId: SESSION_ID,
          status: "scheduled",
          startDate: "2026-10-05",
          endDate: "2026-10-15",
        },
      });
      expect(revalidatePath).toHaveBeenCalledWith("/lists/exams");
      expect(revalidatePath).toHaveBeenCalledWith("/lists/result");
    });

    it("omits optional fields when blank", async () => {
      requireExamManager.mockResolvedValueOnce(actor(SCHOOL_ID, "super_admin"));
      const transaction = createTx([[{ id: SESSION_ID }], []]);
      mockTransaction(transaction);

      await createExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm({
          description: "",
          startDate: "",
          endDate: "",
          status: "draft",
        }),
      );

      expect(
        transaction.inserts.find((record) => record.table === exams)?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        description: null,
        startDate: null,
        endDate: null,
        status: "draft",
      });
    });

    it("rejects duplicate names in the same school and session", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [{ id: SESSION_ID }],
        [{ id: OTHER_EXAM_ID }],
      ]);
      mockTransaction(transaction);

      const state = await createExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm(),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.name).toContain("already used");
      expect(
        transaction.inserts.filter((record) => record.table === exams),
      ).toHaveLength(0);
      expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("rejects academic sessions outside the active school", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const state = await createExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm(),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.academicSessionId).toContain(
        "no longer exists",
      );
      expect(transaction.inserts).toHaveLength(0);
      expect(paramsOfSelect(transaction.selects[0])).toContain(SCHOOL_ID);
    });

    it("maps unique violations to a duplicate-name error", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      dbTransaction.mockRejectedValueOnce(
        Object.assign(new Error("duplicate"), { code: "23505" }),
      );

      const state = await createExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm(),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.name).toContain("already used");
    });

    it("validates dates before opening a transaction", async () => {
      requireExamManager.mockResolvedValueOnce(actor());

      const state = await createExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm({ endDate: "2026-10-01" }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.endDate).toBe(
        "End date cannot be before the start date.",
      );
      expect(dbTransaction).not.toHaveBeenCalled();
    });

    it("returns the guest read-only message without opening a transaction", async () => {
      requireExamManager.mockResolvedValueOnce(null);

      const state = await createExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm(),
      );

      expect(state.status).toBe("error");
      expect(state.message).toContain("Guest preview mode is read-only");
      expect(dbTransaction).not.toHaveBeenCalled();
    });

    it("propagates permission errors for unauthorized roles", async () => {
      requireExamManager.mockRejectedValueOnce(
        new PermissionDeniedError("exam.manage"),
      );

      await expect(
        createExamAction(INITIAL_ACADEMIC_FORM_STATE, examForm()),
      ).rejects.toBeInstanceOf(PermissionDeniedError);
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("updateExamAction", () => {
    it("updates an active-school exam and audits previous and current values", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [examRecord()],
        [{ id: SESSION_ID }],
        [],
      ]);
      mockTransaction(transaction);

      const state = await updateExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm({
          id: EXAM_ID,
          name: "Final Examination",
          status: "ongoing",
        }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Examination updated.",
      });
      expect(transaction.updates).toHaveLength(1);
      expect(transaction.updates[0]?.table).toBe(exams);
      expect(transaction.updates[0]?.values).toMatchObject({
        name: "Final Examination",
        status: "ongoing",
      });
      expect(paramsOf(transaction.updates[0]?.condition)).toEqual(
        expect.arrayContaining([SCHOOL_ID, EXAM_ID]),
      );
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "exam.updated",
        entityType: "exam",
        entityId: EXAM_ID,
        metadata: {
          previous: {
            name: "Midterm Examination",
            status: "scheduled",
          },
          current: {
            name: "Final Examination",
            status: "ongoing",
          },
        },
      });
      expect(revalidatePath).toHaveBeenCalledWith("/lists/exams");
    });

    it("blocks edits to published examinations", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[examRecord({ status: "published" })]]);
      mockTransaction(transaction);

      const state = await updateExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm({ id: EXAM_ID }),
      );

      expect(state.status).toBe("error");
      expect(state.message).toContain("Published examinations cannot be edited");
      expect(transaction.updates).toHaveLength(0);
      expect(transaction.inserts).toHaveLength(0);
    });

    it("blocks changing academic sessions once schedules exist", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [examRecord()],
        [{ id: SESSION_ID }],
        [{ id: SCHEDULE_ID }],
      ]);
      mockTransaction(transaction);

      const state = await updateExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm({
          id: EXAM_ID,
          academicSessionId: OTHER_EXAM_ID,
        }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.academicSessionId).toContain(
        "before changing its academic session",
      );
      expect(transaction.updates).toHaveLength(0);
    });

    it("rejects duplicate names during updates", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [examRecord()],
        [{ id: SESSION_ID }],
        [{ id: OTHER_EXAM_ID }],
      ]);
      mockTransaction(transaction);

      const state = await updateExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm({ id: EXAM_ID, name: "Existing Examination" }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.name).toContain("already used");
      expect(transaction.updates).toHaveLength(0);
      expect(paramsOfSelect(transaction.selects[2])).toEqual(
        expect.arrayContaining([
          SCHOOL_ID,
          SESSION_ID,
          "Existing Examination",
          EXAM_ID,
        ]),
      );
    });

    it("does not update exams owned by another school", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const state = await updateExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm({ id: EXAM_ID }),
      );

      expect(state.status).toBe("error");
      expect(state.message).toBe("The examination no longer exists.");
      expect(paramsOfSelect(transaction.selects[0])).toEqual(
        expect.arrayContaining([EXAM_ID, SCHOOL_ID]),
      );
      expect(transaction.updates).toHaveLength(0);
    });

    it("rejects invalid examination ids before opening a transaction", async () => {
      requireExamManager.mockResolvedValueOnce(actor());

      const state = await updateExamAction(
        INITIAL_ACADEMIC_FORM_STATE,
        examForm({ id: "invalid-id" }),
      );

      expect(state.status).toBe("error");
      expect(state.message).toBe("The selected examination is invalid.");
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("deleteExamAction", () => {
    it("deletes an active-school exam and logs an audit entry", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[examRecord()]]);
      mockTransaction(transaction);

      const result = await deleteExamAction(EXAM_ID);

      expect(result).toEqual({
        status: "success",
        message: 'Examination "Midterm Examination" was deleted.',
      });
      expect(transaction.deletes).toHaveLength(1);
      expect(transaction.deletes[0]?.table).toBe(exams);
      expect(paramsOf(transaction.deletes[0]?.condition)).toEqual(
        expect.arrayContaining([EXAM_ID, SCHOOL_ID]),
      );
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "exam.deleted",
        entityType: "exam",
        entityId: EXAM_ID,
        metadata: {
          name: "Midterm Examination",
          status: "scheduled",
        },
      });
      expect(revalidatePath).toHaveBeenCalledWith("/lists/exams");
    });

    it("blocks deleting published exams", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[examRecord({ status: "published" })]]);
      mockTransaction(transaction);

      const result = await deleteExamAction(EXAM_ID);

      expect(result).toEqual({
        status: "error",
        message: "Published examinations cannot be deleted.",
      });
      expect(transaction.deletes).toHaveLength(0);
      expect(transaction.inserts).toHaveLength(0);
    });

    it("does not delete exams from another school", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const result = await deleteExamAction(EXAM_ID);

      expect(result.status).toBe("error");
      expect(result.message).toBe("The examination no longer exists.");
      expect(transaction.deletes).toHaveLength(0);
      expect(paramsOfSelect(transaction.selects[0])).toContain(SCHOOL_ID);
    });

    it("rejects invalid ids and returns the guest message for guests", async () => {
      requireExamManager.mockResolvedValueOnce(actor());

      await expect(deleteExamAction("bad-id")).resolves.toEqual({
        status: "error",
        message: "Invalid examination.",
      });
      expect(dbTransaction).not.toHaveBeenCalled();

      requireExamManager.mockResolvedValueOnce(null);

      const guestResult = await deleteExamAction(EXAM_ID);
      expect(guestResult.status).toBe("error");
      expect(guestResult.message).toContain("Guest preview mode is read-only");
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("createExamScheduleAction", () => {
    it("creates an active-school exam schedule and logs an audit entry", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [examRecord()],
        [classRow()],
        [subjectRow()],
        [],
      ]);
      mockTransaction(transaction);

      const state = await createExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm(),
      );

      expect(state).toEqual({
        status: "success",
        message: "Exam schedule added.",
      });
      expect(transaction.selects).toHaveLength(4);
      for (const select of transaction.selects) {
        expect(paramsOfSelect(select)).toContain(SCHOOL_ID);
        expect(paramsOfSelect(select)).not.toContain(OTHER_SCHOOL_ID);
      }
      expect(
        transaction.inserts.find((record) => record.table === examSchedules)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        examId: EXAM_ID,
        classId: CLASS_ID,
        subjectId: SUBJECT_ID,
        examDate: "2026-10-06",
        startTime: "09:30",
        durationMinutes: 90,
        room: "Hall A",
        maxMarks: 100,
        passingMarks: 33,
      });
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "exam_schedule.created",
        entityType: "exam_schedule",
        entityId: CREATED_ID,
        metadata: {
          examId: EXAM_ID,
          examName: "Midterm Examination",
          classId: CLASS_ID,
          className: "Grade 6",
          subjectId: SUBJECT_ID,
          subjectName: "Mathematics",
          examDate: "2026-10-06",
        },
      });
    });

    it("blocks scheduling for published examinations", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[examRecord({ status: "published" })]]);
      mockTransaction(transaction);

      const state = await createExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm(),
      );

      expect(state.status).toBe("error");
      expect(state.message).toContain("Published examinations cannot be modified");
      expect(transaction.inserts).toHaveLength(0);
    });

    it("rejects classes outside the examination's academic session", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [examRecord()],
        [classRow({ academicSessionId: OTHER_EXAM_ID })],
      ]);
      mockTransaction(transaction);

      const state = await createExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm(),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.classId).toContain("academic session");
      expect(transaction.inserts).toHaveLength(0);
    });

    it("rejects classes, subjects, and exams from another school", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const missingSubject = createTx([[examRecord()], [classRow()], []]);
      mockTransaction(missingSubject);

      const subjectState = await createExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm(),
      );
      expect(subjectState.status).toBe("error");
      expect(subjectState.fieldErrors?.subjectId).toContain("no longer exists");

      requireExamManager.mockResolvedValueOnce(actor());
      const missingExam = createTx([[]]);
      (dbTransaction as unknown as Mock).mockReset();
      mockTransaction(missingExam);

      const examState = await createExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm(),
      );
      expect(examState.status).toBe("error");
      expect(examState.fieldErrors?.examId).toContain("no longer exists");
      expect(paramsOfSelect(missingExam.selects[0])).toEqual(
        expect.arrayContaining([SCHOOL_ID, EXAM_ID]),
      );
    });

    it("rejects duplicate schedules and unique violations", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const duplicate = createTx([
        [examRecord()],
        [classRow()],
        [subjectRow()],
        [{ id: SCHEDULE_ID }],
      ]);
      mockTransaction(duplicate);

      const state = await createExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm(),
      );
      expect(state.status).toBe("error");
      expect(state.fieldErrors?.subjectId).toContain("already has this subject");
      expect(duplicate.inserts).toHaveLength(0);

      requireExamManager.mockResolvedValueOnce(actor());
      dbTransaction.mockRejectedValueOnce(
        Object.assign(new Error("duplicate"), { code: "23505" }),
      );

      const uniqueState = await createExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm(),
      );
      expect(uniqueState.status).toBe("error");
      expect(uniqueState.fieldErrors?.subjectId).toContain(
        "already has this subject",
      );
    });

    it("validates marks and numeric fields before opening a transaction", async () => {
      requireExamManager.mockResolvedValueOnce(actor());

      const state = await createExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm({ maxMarks: "50", passingMarks: "60" }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.passingMarks).toBe(
        "Passing marks cannot exceed maximum marks.",
      );
      expect(dbTransaction).not.toHaveBeenCalled();

      requireExamManager.mockResolvedValueOnce(actor());
      const invalidDuration = await createExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm({ durationMinutes: "0" }),
      );
      expect(invalidDuration.fieldErrors?.durationMinutes).toContain(
        "at least 1 minute",
      );
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("updateExamScheduleAction", () => {
    it("updates an active-school schedule and audits previous and current values", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [scheduleRecord()],
        [examRecord()],
        [examRecord()],
        [classRow()],
        [subjectRow()],
        [],
      ]);
      mockTransaction(transaction);

      const state = await updateExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm({
          id: SCHEDULE_ID,
          room: "Hall B",
          startTime: "10:00",
          durationMinutes: "120",
          maxMarks: "80",
          passingMarks: "40",
        }),
      );

      expect(state).toEqual({
        status: "success",
        message: "Exam schedule updated.",
      });
      expect(transaction.updates).toHaveLength(1);
      expect(transaction.updates[0]?.table).toBe(examSchedules);
      expect(transaction.updates[0]?.values).toMatchObject({
        examId: EXAM_ID,
        classId: CLASS_ID,
        subjectId: SUBJECT_ID,
        room: "Hall B",
        startTime: "10:00",
        durationMinutes: 120,
        maxMarks: 80,
        passingMarks: 40,
      });
      expect(paramsOf(transaction.updates[0]?.condition)).toEqual(
        expect.arrayContaining([SCHEDULE_ID, SCHOOL_ID]),
      );
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "exam_schedule.updated",
        entityType: "exam_schedule",
        entityId: SCHEDULE_ID,
        metadata: {
          previous: {
            room: "Hall A",
            maxMarks: 100,
            passingMarks: 33,
          },
          current: {
            room: "Hall B",
            maxMarks: 80,
            passingMarks: 40,
          },
        },
      });
    });

    it("blocks edits when the existing or target exam is published", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const existingPublished = createTx([
        [scheduleRecord()],
        [examRecord({ status: "published" })],
      ]);
      mockTransaction(existingPublished);

      const existingState = await updateExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm({ id: SCHEDULE_ID }),
      );
      expect(existingState.status).toBe("error");
      expect(existingState.message).toContain(
        "Published examinations cannot be modified",
      );
      expect(existingPublished.updates).toHaveLength(0);

      requireExamManager.mockResolvedValueOnce(actor());
      const targetPublished = createTx([
        [scheduleRecord()],
        [examRecord()],
        [examRecord({ status: "published" })],
      ]);
      (dbTransaction as unknown as Mock).mockReset();
      mockTransaction(targetPublished);

      const targetState = await updateExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm({ id: SCHEDULE_ID, examId: OTHER_EXAM_ID }),
      );
      expect(targetState.status).toBe("error");
      expect(targetState.message).toContain(
        "Published examinations cannot be modified",
      );
      expect(targetPublished.updates).toHaveLength(0);
    });

    it("rejects duplicate schedule updates", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [scheduleRecord()],
        [examRecord()],
        [examRecord()],
        [classRow()],
        [subjectRow()],
        [{ id: OTHER_EXAM_ID }],
      ]);
      mockTransaction(transaction);

      const state = await updateExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm({ id: SCHEDULE_ID, subjectId: OTHER_EXAM_ID }),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors?.subjectId).toContain("already has this subject");
      expect(transaction.updates).toHaveLength(0);
    });

    it("does not update schedules from another school", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const state = await updateExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm({ id: SCHEDULE_ID }),
      );

      expect(state.status).toBe("error");
      expect(state.message).toBe("The exam schedule no longer exists.");
      expect(paramsOfSelect(transaction.selects[0])).toEqual(
        expect.arrayContaining([SCHEDULE_ID, SCHOOL_ID]),
      );
      expect(transaction.updates).toHaveLength(0);
    });

    it("rejects invalid schedule ids before opening a transaction", async () => {
      requireExamManager.mockResolvedValueOnce(actor());

      const state = await updateExamScheduleAction(
        INITIAL_ACADEMIC_FORM_STATE,
        scheduleForm({ id: "invalid" }),
      );

      expect(state.status).toBe("error");
      expect(state.message).toBe("The selected exam schedule is invalid.");
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });

  describe("deleteExamScheduleAction", () => {
    it("deletes an active-school schedule and logs an audit entry", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [scheduleRecord()],
        [examRecord()],
      ]);
      mockTransaction(transaction);

      const result = await deleteExamScheduleAction(SCHEDULE_ID);

      expect(result).toEqual({
        status: "success",
        message: "Exam schedule was deleted.",
      });
      expect(transaction.deletes).toHaveLength(1);
      expect(transaction.deletes[0]?.table).toBe(examSchedules);
      expect(paramsOf(transaction.deletes[0]?.condition)).toEqual(
        expect.arrayContaining([SCHEDULE_ID, SCHOOL_ID]),
      );
      expect(
        transaction.inserts.find((record) => record.table === auditLogs)
          ?.values,
      ).toMatchObject({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "exam_schedule.deleted",
        entityType: "exam_schedule",
        entityId: SCHEDULE_ID,
        metadata: {
          examId: EXAM_ID,
          classId: CLASS_ID,
          subjectId: SUBJECT_ID,
          examDate: "2026-10-06",
        },
      });
    });

    it("blocks deleting schedules for published exams", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([
        [scheduleRecord()],
        [examRecord({ status: "published" })],
      ]);
      mockTransaction(transaction);

      const result = await deleteExamScheduleAction(SCHEDULE_ID);

      expect(result).toEqual({
        status: "error",
        message: "Published examinations cannot be modified.",
      });
      expect(transaction.deletes).toHaveLength(0);
      expect(transaction.inserts).toHaveLength(0);
    });

    it("does not delete schedules from another school", async () => {
      requireExamManager.mockResolvedValueOnce(actor());
      const transaction = createTx([[]]);
      mockTransaction(transaction);

      const result = await deleteExamScheduleAction(SCHEDULE_ID);

      expect(result.status).toBe("error");
      expect(result.message).toBe("The exam schedule no longer exists.");
      expect(transaction.deletes).toHaveLength(0);
      expect(paramsOfSelect(transaction.selects[0])).toEqual(
        expect.arrayContaining([SCHEDULE_ID, SCHOOL_ID]),
      );
    });

    it("rejects invalid ids and returns the guest message for guests", async () => {
      requireExamManager.mockResolvedValueOnce(actor());

      await expect(deleteExamScheduleAction("bad-id")).resolves.toEqual({
        status: "error",
        message: "Invalid exam schedule.",
      });
      expect(dbTransaction).not.toHaveBeenCalled();

      requireExamManager.mockResolvedValueOnce(null);

      const guestResult = await deleteExamScheduleAction(SCHEDULE_ID);
      expect(guestResult.status).toBe("error");
      expect(guestResult.message).toContain("Guest preview mode is read-only");
      expect(dbTransaction).not.toHaveBeenCalled();
    });
  });
});
