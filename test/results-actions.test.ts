import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const dbTransaction = vi.hoisted(() => vi.fn());
const requireResultPublisher = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { transaction: dbTransaction },
}));
vi.mock("@/lib/results/access", () => ({
  requireResultPublisher,
  RESULTS_GUEST_READ_ONLY_MESSAGE:
    "Guest preview mode is read-only. Sign in as an assigned class teacher or administrator to calculate or publish results.",
}));
vi.mock("next/cache", () => ({
  revalidatePath,
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { PermissionDeniedError } from "@/lib/auth/permissions";
import { auditLogs, examResults } from "@/lib/db/schema";
import {
  calculateResultsAction,
  publishResultsAction,
} from "@/lib/results/actions";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const TEACHER_ID = "44444444-4444-4444-8444-444444444444";
const EXAM_ID = "55555555-5555-4555-8555-555555555555";
const CLASS_ID = "66666666-6666-4666-8666-666666666666";
const OTHER_CLASS_ID = "77777777-7777-4777-8777-777777777777";
const SECTION_ID = "88888888-8888-4888-8888-888888888888";
const STUDENT_ONE_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const STUDENT_TWO_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const EXISTING_RESULT_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const SCALE_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const OTHER_SECTION_ID = "99999999-9999-4999-8999-999999999999";
const OTHER_SCHOOL_EXAM_ID = "12121212-1212-4121-8121-121212121212";
const OTHER_SCHOOL_CLASS_ID = "23232323-2323-4232-8232-232323232323";
const OTHER_SCHOOL_SECTION_ID = "34343434-3434-4343-8343-343434343434";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

type SelectRecord = {
  rows: unknown[];
  conditions: unknown[];
  orderByCalls: number;
  limitCalls: number;
};
type WriteRecord = { table: unknown; values?: unknown };

function createTx(
  selectResults: unknown[][],
  options: { uniqueViolation?: boolean } = {},
) {
  const queue = [...selectResults];
  const selects: SelectRecord[] = [];
  const inserts: WriteRecord[] = [];
  const updates: Array<WriteRecord & { condition?: unknown }> = [];

  const select = vi.fn(() => {
    const record: SelectRecord = {
      rows: queue.shift() ?? [],
      conditions: [],
      orderByCalls: 0,
      limitCalls: 0,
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
    chain.orderBy = vi.fn(() => {
      record.orderByCalls += 1;
      return resolved;
    });
    chain.limit = vi.fn(() => {
      record.limitCalls += 1;
      return resolved;
    });
    chain.then = resolved.then.bind(resolved);

    return chain;
  });

  const insert = vi.fn((table: unknown) => ({
    values: vi.fn((values: unknown) => {
      if (options.uniqueViolation && table === examResults) {
        throw Object.assign(new Error("duplicate"), { code: "23505" });
      }

      inserts.push({ table, values });
      const rows = (Array.isArray(values) ? values : [values]).map(
        (value, index) => ({
          id:
            table === examResults ? `inserted-result-${index + 1}` : `audit-${index + 1}`,
          ...(value as Record<string, unknown>),
        }),
      );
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

  return {
    tx: { select, insert, update },
    selects,
    inserts,
    updates,
  };
}

function paramsOfSelect(record: SelectRecord | undefined): unknown[] {
  return (record?.conditions ?? []).flatMap((condition) => paramsOf(condition));
}

function actor(
  role: "admin" | "super_admin" | "class_teacher" = "admin",
  schoolId = SCHOOL_ID,
) {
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

function resultForm(overrides: Record<string, string> = {}) {
  return formData({
    examId: EXAM_ID,
    classId: CLASS_ID,
    sectionId: SECTION_ID,
    ...overrides,
  });
}

function examRow(overrides: Record<string, unknown> = {}) {
  return { id: EXAM_ID, name: "Midterm Examination", status: "completed", ...overrides };
}

function classRow(overrides: Record<string, unknown> = {}) {
  return { id: CLASS_ID, name: "Grade 6", ...overrides };
}

function sectionRow(overrides: Record<string, unknown> = {}) {
  return { id: SECTION_ID, classId: CLASS_ID, name: "A", ...overrides };
}

function scheduleRows() {
  return [
    { id: "math", maxMarks: 100, passingMarks: 33 },
    { id: "english", maxMarks: 100, passingMarks: 33 },
  ];
}

function studentRows() {
  return [
    { id: STUDENT_ONE_ID, name: "Sara Khan", admissionNumber: "ADM-2026-0001" },
    { id: STUDENT_TWO_ID, name: "Omar Khan", admissionNumber: "ADM-2026-0002" },
  ];
}

function markedRows() {
  return [
    {
      examScheduleId: "math",
      studentId: STUDENT_ONE_ID,
      marksObtained: 85,
      isAbsent: false,
    },
    {
      examScheduleId: "english",
      studentId: STUDENT_ONE_ID,
      marksObtained: 75,
      isAbsent: false,
    },
    {
      examScheduleId: "math",
      studentId: STUDENT_TWO_ID,
      marksObtained: 40,
      isAbsent: false,
    },
    {
      examScheduleId: "english",
      studentId: STUDENT_TWO_ID,
      marksObtained: 30,
      isAbsent: false,
    },
  ];
}

function scaleAndBands() {
  return [
    [{ id: SCALE_ID, name: "Percentage Grading Scale" }],
    [
      {
        grade: "A+",
        minPercentage: 80,
        maxPercentage: 100,
        gradePoint: 4,
      },
      {
        grade: "F",
        minPercentage: 0,
        maxPercentage: 49.99,
        gradePoint: 0,
      },
    ],
  ];
}

function mockTransaction(transaction: ReturnType<typeof createTx>) {
  (dbTransaction as unknown as Mock).mockImplementationOnce(
    async (callback: (transaction: unknown) => unknown) =>
      callback(transaction.tx),
  );
}

describe("results actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the guest read-only message without opening a transaction", async () => {
    requireResultPublisher.mockResolvedValueOnce(null);

    const state = await calculateResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );

    expect(state).toEqual({
      status: "error",
      message:
        "Guest preview mode is read-only. Sign in as an assigned class teacher or administrator to calculate or publish results.",
    });
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("propagates permission errors from the publisher guard", async () => {
    requireResultPublisher.mockRejectedValueOnce(
      new PermissionDeniedError("result.publish"),
    );

    await expect(
      publishResultsAction(INITIAL_ACADEMIC_FORM_STATE, resultForm()),
    ).rejects.toBeInstanceOf(PermissionDeniedError);
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("rejects invalid selection before opening a transaction", async () => {
    requireResultPublisher.mockResolvedValueOnce(actor());

    const state = await calculateResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm({ examId: "bad" }),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe("Please correct the errors below.");
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("calculates draft results, updates existing rows, inserts new rows, and audits", async () => {
    requireResultPublisher.mockResolvedValueOnce(actor());
    const transaction = createTx([
      [examRow()],
      [classRow()],
      [sectionRow()],
      scheduleRows(),
      studentRows(),
      markedRows(),
      [
        {
          id: EXISTING_RESULT_ID,
          studentId: STUDENT_ONE_ID,
          publicationStatus: "draft",
        },
      ],
      ...scaleAndBands(),
    ]);
    mockTransaction(transaction);

    const state = await calculateResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );

    expect(state).toEqual({
      status: "success",
      message: "Draft results calculated for 2 students.",
    });
    expect(transaction.selects).toHaveLength(9);
    for (const select of transaction.selects) {
      expect(paramsOfSelect(select)).toContain(SCHOOL_ID);
      expect(paramsOfSelect(select)).not.toContain(OTHER_SCHOOL_ID);
    }

    expect(transaction.updates).toHaveLength(1);
    expect(transaction.updates[0]?.table).toBe(examResults);
    expect(transaction.updates[0]?.values).toMatchObject({
      totalMarks: 200,
      obtainedMarks: 160,
      percentage: 80,
      grade: "A+",
      gradePoint: 4,
      status: "pass",
      publicationStatus: "draft",
      publishedAt: null,
      publishedById: null,
      updatedAt: expect.any(Date),
    });
    expect(paramsOf(transaction.updates[0]?.condition)).toEqual(
      expect.arrayContaining([EXISTING_RESULT_ID, SCHOOL_ID]),
    );

    const resultInsert = transaction.inserts.find(
      (record) => record.table === examResults,
    );
    expect(resultInsert?.values).toEqual([
      expect.objectContaining({
        schoolId: SCHOOL_ID,
        examId: EXAM_ID,
        studentId: STUDENT_TWO_ID,
        totalMarks: 200,
        obtainedMarks: 70,
        percentage: 35,
        grade: "F",
        gradePoint: 0,
        status: "fail",
        publicationStatus: "draft",
        publishedAt: null,
        publishedById: null,
      }),
    ]);

    const audit = transaction.inserts.find(
      (record) => record.table === auditLogs,
    )?.values as Record<string, unknown>;
    expect(audit).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: ACTOR_ID,
      action: "results.calculated",
      entityType: "exam",
      entityId: EXAM_ID,
      metadata: expect.objectContaining({
        examId: EXAM_ID,
        examName: "Midterm Examination",
        classId: CLASS_ID,
        className: "Grade 6",
        sectionId: SECTION_ID,
        sectionName: "A",
        studentCount: 2,
        totalMarks: 200,
        statusCounts: { pass: 1, fail: 1, incomplete: 0 },
        gradingScale: "Percentage Grading Scale",
        publicationStatus: "draft",
      }),
    });

    expect(revalidatePath).toHaveBeenCalledWith("/academic/results");
    expect(revalidatePath).toHaveBeenCalledWith("/academic/marks");
    expect(revalidatePath).toHaveBeenCalledWith("/lists/result");
    expect(revalidatePath).toHaveBeenCalledWith("/student");
    expect(revalidatePath).toHaveBeenCalledWith("/parent");
  });

  it("publishes results with publisher metadata and audit log", async () => {
    requireResultPublisher.mockResolvedValueOnce(actor());
    const transaction = createTx([
      [examRow()],
      [classRow()],
      [sectionRow()],
      scheduleRows(),
      studentRows(),
      markedRows(),
      [],
      ...scaleAndBands(),
    ]);
    mockTransaction(transaction);

    const state = await publishResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );

    expect(state).toEqual({
      status: "success",
      message: "Results published for 2 students.",
    });
    expect(transaction.updates).toHaveLength(0);
    const resultInsert = transaction.inserts.find(
      (record) => record.table === examResults,
    );
    const insertedRows = resultInsert?.values as Array<
      Record<string, unknown>
    >;
    expect(insertedRows).toHaveLength(2);
    for (const row of insertedRows) {
      expect(row).toMatchObject({
        schoolId: SCHOOL_ID,
        examId: EXAM_ID,
        publicationStatus: "published",
        publishedAt: expect.any(Date),
        publishedById: ACTOR_ID,
      });
    }

    const audit = transaction.inserts.find(
      (record) => record.table === auditLogs,
    )?.values as Record<string, unknown>;
    expect(audit).toMatchObject({
      action: "results.published",
      metadata: expect.objectContaining({
        publicationStatus: "published",
        publishedAt: expect.any(String),
        statusCounts: { pass: 1, fail: 1, incomplete: 0 },
      }),
    });
  });

  it("lets a class teacher calculate and publish their assigned class section", async () => {
    requireResultPublisher.mockResolvedValueOnce(actor("class_teacher"));
    const transaction = createTx([
      [{ id: TEACHER_ID }],
      [{ classId: CLASS_ID, sectionId: SECTION_ID }],
      [],
      [examRow()],
      [classRow()],
      [sectionRow()],
      scheduleRows(),
      studentRows(),
      markedRows(),
      [],
      ...scaleAndBands(),
    ]);
    mockTransaction(transaction);

    const state = await publishResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );

    expect(state.status).toBe("success");
    expect(transaction.selects[0]?.rows).toEqual([{ id: TEACHER_ID }]);
    expect(transaction.inserts.some((record) => record.table === examResults)).toBe(
      true,
    );
  });

  it("blocks a class teacher who is not assigned as class teacher of the section", async () => {
    requireResultPublisher.mockResolvedValueOnce(actor("class_teacher"));
    const transaction = createTx([
      [{ id: TEACHER_ID }],
      [],
      [{ classId: CLASS_ID, sectionId: SECTION_ID }],
    ]);
    mockTransaction(transaction);

    const state = await publishResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe(
      "You can only calculate or publish results for your assigned class section.",
    );
    expect(state.fieldErrors?.sectionId).toContain(
      "not assigned as the class teacher",
    );
    expect(transaction.selects).toHaveLength(3);
    expect(transaction.inserts).toHaveLength(0);
  });

  it("blocks a class teacher from publishing outside their assigned class section", async () => {
    requireResultPublisher.mockResolvedValueOnce(actor("class_teacher"));
    const transaction = createTx([
      [{ id: TEACHER_ID }],
      [{ classId: CLASS_ID, sectionId: OTHER_SECTION_ID }],
      [{ classId: CLASS_ID, sectionId: SECTION_ID }],
    ]);
    mockTransaction(transaction);

    const state = await publishResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm({ sectionId: SECTION_ID }),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe(
      "You can only calculate or publish results for your assigned class section.",
    );
    expect(state.fieldErrors?.sectionId).toContain(
      "not assigned as the class teacher",
    );
    expect(transaction.selects).toHaveLength(3);
    expect(transaction.inserts).toHaveLength(0);
    expect(transaction.updates).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("keeps an admin's result publication scoped to their active school", async () => {
    requireResultPublisher.mockResolvedValueOnce(actor("admin", SCHOOL_ID));
    const transaction = createTx([[]]);
    mockTransaction(transaction);

    const state = await publishResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm({
        examId: OTHER_SCHOOL_EXAM_ID,
        classId: OTHER_SCHOOL_CLASS_ID,
        sectionId: OTHER_SCHOOL_SECTION_ID,
      }),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe("Select a valid examination.");
    expect(transaction.selects).toHaveLength(1);
    const params = paramsOfSelect(transaction.selects[0]);
    expect(params).toEqual(
      expect.arrayContaining([OTHER_SCHOOL_EXAM_ID, SCHOOL_ID]),
    );
    expect(params).not.toContain(OTHER_SCHOOL_ID);
    expect(transaction.inserts).toHaveLength(0);
    expect(transaction.updates).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("blocks recalculation when published results already exist", async () => {
    requireResultPublisher.mockResolvedValueOnce(actor());
    const transaction = createTx([
      [examRow()],
      [classRow()],
      [sectionRow()],
      scheduleRows(),
      studentRows(),
      markedRows(),
      [
        {
          id: EXISTING_RESULT_ID,
          studentId: STUDENT_ONE_ID,
          publicationStatus: "published",
        },
      ],
    ]);
    mockTransaction(transaction);

    const state = await calculateResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );

    expect(state.status).toBe("error");
    expect(state.message).toContain("Published results");
    expect(transaction.inserts).toHaveLength(0);
    expect(transaction.updates).toHaveLength(0);
  });

  it("blocks republishing already published results", async () => {
    requireResultPublisher.mockResolvedValueOnce(actor());
    const transaction = createTx([
      [examRow()],
      [classRow()],
      [sectionRow()],
      scheduleRows(),
      studentRows(),
      markedRows(),
      [
        {
          id: EXISTING_RESULT_ID,
          studentId: STUDENT_ONE_ID,
          publicationStatus: "published",
        },
      ],
    ]);
    mockTransaction(transaction);

    const state = await publishResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe(
      "Results for this class section are already published.",
    );
  });

  it("validates references, schedules, class membership, and active students", async () => {
    requireResultPublisher.mockResolvedValueOnce(actor());
    const noExam = createTx([[]]);
    mockTransaction(noExam);
    let state = await calculateResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );
    expect(state.message).toBe("Select a valid examination.");

    requireResultPublisher.mockResolvedValueOnce(actor());
    const noClass = createTx([[examRow()], []]);
    mockTransaction(noClass);
    state = await calculateResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );
    expect(state.message).toBe("Select a valid class.");

    requireResultPublisher.mockResolvedValueOnce(actor());
    const badSection = createTx([
      [examRow()],
      [classRow()],
      [sectionRow({ classId: OTHER_CLASS_ID })],
    ]);
    mockTransaction(badSection);
    state = await calculateResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );
    expect(state.fieldErrors?.sectionId).toContain(
      "belongs to the selected class",
    );

    requireResultPublisher.mockResolvedValueOnce(actor());
    const noSchedules = createTx([
      [examRow()],
      [classRow()],
      [sectionRow()],
      [],
    ]);
    mockTransaction(noSchedules);
    state = await calculateResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );
    expect(state.message).toBe(
      "No subjects are scheduled for this examination and class.",
    );

    requireResultPublisher.mockResolvedValueOnce(actor());
    const noStudents = createTx([
      [examRow()],
      [classRow()],
      [sectionRow()],
      scheduleRows(),
      [],
    ]);
    mockTransaction(noStudents);
    state = await calculateResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );
    expect(state.message).toBe(
      "There are no active students in the selected class section.",
    );
  });

  it("converts unique violations into a reloadable error", async () => {
    requireResultPublisher.mockResolvedValueOnce(actor());
    const transaction = createTx(
      [
        [examRow()],
        [classRow()],
        [sectionRow()],
        scheduleRows(),
        studentRows(),
        markedRows(),
        [],
        ...scaleAndBands(),
      ],
      { uniqueViolation: true },
    );
    mockTransaction(transaction);

    const state = await publishResultsAction(
      INITIAL_ACADEMIC_FORM_STATE,
      resultForm(),
    );

    expect(state.status).toBe("error");
    expect(state.message).toContain("Results changed while this request");
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
