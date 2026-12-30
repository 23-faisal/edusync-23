import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const dbTransaction = vi.hoisted(() => vi.fn());
const requireMarksEntryActor = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { transaction: dbTransaction },
}));
vi.mock("@/lib/marks/access", () => ({
  requireMarksEntryActor,
  MARKS_GUEST_READ_ONLY_MESSAGE:
    "Guest preview mode is read-only. Sign in as a teacher or administrator to enter marks.",
}));
vi.mock("next/cache", () => ({
  revalidatePath,
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { PermissionDeniedError } from "@/lib/auth/permissions";
import { auditLogs, marks } from "@/lib/db/schema";
import { saveMarksAction } from "@/lib/marks/actions";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const TEACHER_ID = "44444444-4444-4444-8444-444444444444";
const EXAM_ID = "55555555-5555-4555-8555-555555555555";
const SCHEDULE_ID = "66666666-6666-4666-8666-666666666666";
const CLASS_ID = "77777777-7777-4777-8777-777777777777";
const OTHER_CLASS_ID = "88888888-8888-4888-8888-888888888888";
const SECTION_ID = "99999999-9999-4999-8999-999999999999";
const OTHER_SECTION_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SUBJECT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OTHER_SUBJECT_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const STUDENT_ONE_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const STUDENT_TWO_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const STUDENT_THREE_ID = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const EXISTING_MARK_ID = "12121212-1212-4121-8121-121212121212";
const INSERTED_MARK_ID = "inserted-mark-1";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

type SelectRecord = { rows: unknown[]; conditions: unknown[] };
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
    values: vi.fn((values: unknown) => {
      if (options.uniqueViolation && table === marks) {
        throw Object.assign(new Error("duplicate"), { code: "23505" });
      }

      inserts.push({ table, values });
      const rows = (Array.isArray(values) ? values : [values]).map(
        (value, index) => ({
          id: `inserted-mark-${index + 1}`,
          ...(value as Record<string, unknown>),
        }),
      );
      const resolved = Promise.resolve(rows);

      return Object.assign(resolved, {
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
  role: "admin" | "super_admin" | "teacher" | "class_teacher" = "admin",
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

type EntryInput = {
  studentId: string;
  isAbsent: boolean;
  marksObtained: number | null;
  remarks?: string | null;
};

function marksForm(
  entries: EntryInput[],
  overrides: Record<string, string> = {},
) {
  return formData({
    examScheduleId: SCHEDULE_ID,
    sectionId: SECTION_ID,
    entries: JSON.stringify(entries),
    ...overrides,
  });
}

function scheduleRow(overrides: Record<string, unknown> = {}) {
  return {
    id: SCHEDULE_ID,
    examId: EXAM_ID,
    examName: "Midterm Examination",
    examStatus: "scheduled",
    examDate: "2026-10-06",
    classId: CLASS_ID,
    className: "Grade 6",
    subjectId: SUBJECT_ID,
    subjectName: "Mathematics",
    maxMarks: 100,
    passingMarks: 33,
    ...overrides,
  };
}

function sectionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: SECTION_ID,
    classId: CLASS_ID,
    name: "A",
    ...overrides,
  };
}

function studentRow(
  id: string,
  name: string,
  admissionNumber: string,
) {
  return { id, name, admissionNumber };
}

function existingMarkRow(overrides: Record<string, unknown> = {}) {
  return {
    id: EXISTING_MARK_ID,
    studentId: STUDENT_ONE_ID,
    marksObtained: 60,
    isAbsent: false,
    remarks: null,
    ...overrides,
  };
}

function mockTransaction(transaction: ReturnType<typeof createTx>) {
  (dbTransaction as unknown as Mock).mockImplementationOnce(
    async (callback: (transaction: unknown) => unknown) =>
      callback(transaction.tx),
  );
}

describe("marks actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the guest read-only message without opening a transaction", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(null);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: 80,
        },
      ]),
    );

    expect(state).toEqual({
      status: "error",
      message:
        "Guest preview mode is read-only. Sign in as a teacher or administrator to enter marks.",
    });
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("propagates permission errors from the entry guard", async () => {
    requireMarksEntryActor.mockRejectedValueOnce(
      new PermissionDeniedError("result.marks.enter"),
    );

    await expect(
      saveMarksAction(
        INITIAL_ACADEMIC_FORM_STATE,
        marksForm([
          {
            studentId: STUDENT_ONE_ID,
            isAbsent: false,
            marksObtained: 80,
          },
        ]),
      ),
    ).rejects.toBeInstanceOf(PermissionDeniedError);
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("rejects malformed entries JSON without opening a transaction", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor());

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([], { entries: "not-json" }),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe(
      "Invalid marks data. Reload the page and try again.",
    );
    expect(state.fieldErrors?.entries).toBe("The marks entries could not be read.");
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("rejects schema-invalid marks before querying the database", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor());

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: -5,
        },
      ]),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe("Please correct the errors below.");
    expect(state.fieldErrors?.entries).toContain("negative");
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("enters new marks, updates existing marks, and logs audit entries", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor());
    const transaction = createTx([
      [scheduleRow()],
      [sectionRow()],
      [],
      [
        studentRow(STUDENT_ONE_ID, "Sara Khan", "ADM-2026-0001"),
        studentRow(STUDENT_TWO_ID, "Omar Khan", "ADM-2026-0002"),
        studentRow(STUDENT_THREE_ID, "Ayesha Ali", "ADM-2026-0003"),
      ],
      [existingMarkRow()],
    ]);
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: 75,
          remarks: "  Better  ",
        },
        {
          studentId: STUDENT_TWO_ID,
          isAbsent: true,
          marksObtained: 10,
          remarks: "Medical leave",
        },
        {
          studentId: STUDENT_THREE_ID,
          isAbsent: false,
          marksObtained: null,
          remarks: null,
        },
      ]),
    );

    expect(state).toEqual({
      status: "success",
      message: "Marks saved: 1 student entered and 1 student updated.",
    });
    expect(transaction.selects).toHaveLength(5);
    for (const select of transaction.selects) {
      expect(paramsOfSelect(select)).toContain(SCHOOL_ID);
      expect(paramsOfSelect(select)).not.toContain(OTHER_SCHOOL_ID);
    }
    expect(paramsOfSelect(transaction.selects[0])).toEqual(
      expect.arrayContaining([SCHEDULE_ID, SCHOOL_ID]),
    );
    expect(paramsOfSelect(transaction.selects[1])).toEqual(
      expect.arrayContaining([SECTION_ID, SCHOOL_ID]),
    );
    expect(paramsOfSelect(transaction.selects[2])).toEqual(
      expect.arrayContaining([SCHOOL_ID, CLASS_ID, SECTION_ID]),
    );
    expect(paramsOfSelect(transaction.selects[3])).toEqual(
      expect.arrayContaining([
        SCHOOL_ID,
        CLASS_ID,
        SECTION_ID,
        STUDENT_ONE_ID,
      ]),
    );
    expect(paramsOfSelect(transaction.selects[4])).toEqual(
      expect.arrayContaining([SCHOOL_ID, SCHEDULE_ID, STUDENT_ONE_ID]),
    );

    expect(transaction.updates).toHaveLength(1);
    expect(transaction.updates[0]?.table).toBe(marks);
    expect(transaction.updates[0]?.values).toMatchObject({
      marksObtained: 75,
      isAbsent: false,
      remarks: "Better",
      enteredById: ACTOR_ID,
      updatedAt: expect.any(Date),
    });
    expect(paramsOf(transaction.updates[0]?.condition)).toEqual(
      expect.arrayContaining([EXISTING_MARK_ID, SCHOOL_ID]),
    );

    const markInsert = transaction.inserts.find(
      (record) => record.table === marks,
    );
    expect(markInsert?.values).toEqual([
      expect.objectContaining({
        schoolId: SCHOOL_ID,
        examScheduleId: SCHEDULE_ID,
        studentId: STUDENT_TWO_ID,
        marksObtained: 0,
        isAbsent: true,
        remarks: "Medical leave",
        enteredById: ACTOR_ID,
      }),
    ]);

    const auditRows = transaction.inserts.find(
      (record) => record.table === auditLogs,
    )?.values as Array<Record<string, unknown>>;
    expect(auditRows).toHaveLength(2);

    expect(auditRows.find((row) => row.action === "marks.updated")).toEqual(
      expect.objectContaining({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        entityType: "mark",
        entityId: EXISTING_MARK_ID,
        metadata: expect.objectContaining({
          examScheduleId: SCHEDULE_ID,
          studentId: STUDENT_ONE_ID,
          studentName: "Sara Khan",
          admissionNumber: "ADM-2026-0001",
          sectionId: SECTION_ID,
          sectionName: "A",
          previous: {
            marksObtained: 60,
            isAbsent: false,
            remarks: null,
          },
          current: {
            marksObtained: 75,
            isAbsent: false,
            remarks: "Better",
          },
        }),
      }),
    );

    expect(auditRows.find((row) => row.action === "marks.entered")).toEqual(
      expect.objectContaining({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        entityType: "mark",
        entityId: INSERTED_MARK_ID,
        metadata: expect.objectContaining({
          studentId: STUDENT_TWO_ID,
          studentName: "Omar Khan",
          marksObtained: 0,
          isAbsent: true,
          remarks: "Medical leave",
        }),
      }),
    );

    expect(revalidatePath).toHaveBeenCalledWith("/academic/marks");
    expect(revalidatePath).toHaveBeenCalledWith("/lists/result");
  });

  it("treats unchanged marks as up to date without writing or auditing", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor());
    const transaction = createTx([
      [scheduleRow()],
      [sectionRow()],
      [],
      [studentRow(STUDENT_ONE_ID, "Sara Khan", "ADM-2026-0001")],
      [existingMarkRow()],
    ]);
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: 60,
          remarks: null,
        },
      ]),
    );

    expect(state).toEqual({
      status: "success",
      message: "Marks are already up to date.",
    });
    expect(transaction.updates).toHaveLength(0);
    expect(transaction.inserts).toHaveLength(0);
  });

  it("does not allow clearing already recorded marks if the student is not absent", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor());
    const transaction = createTx([
      [scheduleRow()],
      [sectionRow()],
      [],
      [studentRow(STUDENT_ONE_ID, "Sara Khan", "ADM-2026-0001")],
      [existingMarkRow()],
    ]);
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: null,
          remarks: null,
        },
      ]),
    );

    expect(state.status).toBe("error");
    expect(state.message).toContain("already has recorded marks");
    expect(state.fieldErrors?.entries).toContain(
      "Recorded marks cannot be cleared",
    );
    expect(transaction.updates).toHaveLength(0);
    expect(transaction.inserts).toHaveLength(0);
  });

  it("rejects marks above the examination maximum", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor());
    const transaction = createTx([
      [scheduleRow({ maxMarks: 100 })],
      [sectionRow()],
      [],
      [studentRow(STUDENT_ONE_ID, "Sara Khan", "ADM-2026-0001")],
      [],
    ]);
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: 105,
          remarks: null,
        },
      ]),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe(
      "Marks obtained cannot exceed the maximum marks (100) for this examination.",
    );
    expect(state.fieldErrors?.entries).toContain("maximum marks (100)");
    expect(transaction.updates).toHaveLength(0);
    expect(transaction.inserts).toHaveLength(0);
  });

  it("requires at least one entered or absent student", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor());
    const transaction = createTx([
      [scheduleRow()],
      [sectionRow()],
      [],
      [studentRow(STUDENT_ONE_ID, "Sara Khan", "ADM-2026-0001")],
      [],
    ]);
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: null,
          remarks: null,
        },
      ]),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe(
      "Enter marks for at least one student or mark a student absent.",
    );
    expect(transaction.inserts).toHaveLength(0);
  });

  it("locks marks once the examination is published", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor());
    const transaction = createTx([[scheduleRow({ examStatus: "published" })]]);
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: 80,
        },
      ]),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe(
      "Marks cannot be changed after the examination results are published.",
    );
    expect(transaction.selects).toHaveLength(1);
    expect(transaction.inserts).toHaveLength(0);
  });

  it("locks marks when results for the class section are published", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor());
    const transaction = createTx([
      [scheduleRow({ examStatus: "completed" })],
      [sectionRow()],
      [{ id: "published-result" }],
    ]);
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: 80,
        },
      ]),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe(
      "Results for this class section have been published, so marks are locked and cannot be changed.",
    );
    expect(transaction.selects).toHaveLength(3);
    expect(transaction.inserts).toHaveLength(0);
  });

  it("rejects a section that does not belong to the schedule class", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor());
    const transaction = createTx([
      [scheduleRow()],
      [sectionRow({ classId: OTHER_CLASS_ID })],
      [],
    ]);
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: 80,
        },
      ]),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe("Select a valid class section.");
    expect(state.fieldErrors?.sectionId).toContain(
      "belongs to the selected examination's class",
    );
    expect(transaction.selects).toHaveLength(2);
  });

  it("rejects students who are not active in the selected class section", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor());
    const transaction = createTx([
      [scheduleRow()],
      [sectionRow()],
      [],
      [studentRow(STUDENT_ONE_ID, "Sara Khan", "ADM-2026-0001")],
    ]);
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: 80,
        },
        {
          studentId: STUDENT_TWO_ID,
          isAbsent: false,
          marksObtained: 70,
        },
      ]),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe(
      "Some selected students are not active in this class section.",
    );
    expect(state.fieldErrors?.entries).toContain(
      "Only active students enrolled in the selected class section can receive marks.",
    );
    expect(transaction.inserts).toHaveLength(0);
  });

  it("rejects subject teachers for classes and subjects they are not assigned to", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor("teacher"));
    const transaction = createTx([
      [{ id: TEACHER_ID }],
      [],
      [
        {
          classId: CLASS_ID,
          subjectId: OTHER_SUBJECT_ID,
          sectionId: SECTION_ID,
        },
      ],
      [scheduleRow({ subjectId: SUBJECT_ID })],
    ]);
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: 80,
        },
      ]),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe(
      "You can only enter marks for classes and subjects assigned to you.",
    );
    expect(state.fieldErrors?.examScheduleId).toContain(
      "not assigned to this class and subject",
    );
    expect(transaction.selects).toHaveLength(4);
    expect(transaction.inserts).toHaveLength(0);
  });

  it("rejects subject teachers for sections they are not assigned to", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor("teacher"));
    const transaction = createTx([
      [{ id: TEACHER_ID }],
      [],
      [
        {
          classId: CLASS_ID,
          subjectId: SUBJECT_ID,
          sectionId: SECTION_ID,
        },
      ],
      [scheduleRow()],
      [sectionRow({ id: OTHER_SECTION_ID })],
      [],
    ]);
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm(
        [
          {
            studentId: STUDENT_ONE_ID,
            isAbsent: false,
            marksObtained: 80,
          },
        ],
        { sectionId: OTHER_SECTION_ID },
      ),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe(
      "You can only enter marks for class sections assigned to you.",
    );
    expect(state.fieldErrors?.sectionId).toContain(
      "not assigned to this class section",
    );
    expect(transaction.selects).toHaveLength(5);
    expect(transaction.inserts).toHaveLength(0);
  });

  it("lets class teachers enter marks for any subject in their assigned class section", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor("class_teacher"));
    const transaction = createTx([
      [{ id: TEACHER_ID }],
      [{ classId: CLASS_ID, sectionId: SECTION_ID }],
      [],
      [
        scheduleRow({
          subjectId: OTHER_SUBJECT_ID,
          subjectName: "English",
        }),
      ],
      [sectionRow()],
      [],
      [studentRow(STUDENT_ONE_ID, "Sara Khan", "ADM-2026-0001")],
      [],
    ]);
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: 88,
        },
      ]),
    );

    expect(state).toEqual({
      status: "success",
      message: "Marks entered for 1 student.",
    });
    expect(transaction.selects).toHaveLength(8);
    expect(transaction.inserts).toHaveLength(2);
  });

  it("converts unique violations into a duplicate-prevention error", async () => {
    requireMarksEntryActor.mockResolvedValueOnce(actor());
    const transaction = createTx(
      [
        [scheduleRow()],
        [sectionRow()],
      [],
        [studentRow(STUDENT_ONE_ID, "Sara Khan", "ADM-2026-0001")],
        [],
      ],
      { uniqueViolation: true },
    );
    mockTransaction(transaction);

    const state = await saveMarksAction(
      INITIAL_ACADEMIC_FORM_STATE,
      marksForm([
        {
          studentId: STUDENT_ONE_ID,
          isAbsent: false,
          marksObtained: 80,
        },
      ]),
    );

    expect(state.status).toBe("error");
    expect(state.message).toBe(
      "Marks have already been entered for one or more students. Reload the page and try again.",
    );
    expect(state.fieldErrors?.entries).toContain(
      "One or more marks were entered by another user",
    );
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
