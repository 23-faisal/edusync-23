import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbTransaction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { transaction: dbTransaction },
}));

import {
  evaluateStudentAbsenceAlerts,
  evaluateStudentAbsenceAlertsInTransaction,
} from "@/lib/attendance/absence-alerts";
import {
  attendanceAlerts,
  auditLogs,
  type AttendanceAlertRule,
} from "@/lib/db/schema";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const STUDENT_ID = "33333333-3333-4333-8333-333333333333";
const TEACHER_USER_ID = "44444444-4444-4444-8444-444444444444";
const ACTOR_ID = "55555555-5555-4555-8555-555555555555";
const CLASS_ID = "66666666-6666-4666-8666-666666666666";
const SECTION_ID = "77777777-7777-4777-8777-777777777777";
const DATE = "2026-09-14";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

type SelectRecord = {
  rows: unknown[];
  fromTable: string | null;
  joinTables: string[];
  joinConditions: unknown[];
  conditions: unknown[];
  limitCalls: number[];
};

type InsertRecord = {
  table: unknown;
  values: unknown;
};

function makeThenable<T>(result: T, extra: Record<string, unknown> = {}) {
  return Object.assign(Promise.resolve(result), extra);
}

function createTx(
  selectResults: unknown[][],
  options: { conflictRules?: ReadonlySet<AttendanceAlertRule> } = {},
) {
  const queue = [...selectResults];
  const records: SelectRecord[] = [];
  const inserts: InsertRecord[] = [];

  const select = vi.fn(() => {
    const record: SelectRecord = {
      rows: queue.shift() ?? [],
      fromTable: null,
      joinTables: [],
      joinConditions: [],
      conditions: [],
      limitCalls: [],
    };
    records.push(record);

    const chain: Record<string, unknown> = {};
    chain.from = vi.fn((table: Parameters<typeof getTableName>[0]) => {
      record.fromTable = getTableName(table);
      return chain;
    });
    chain.innerJoin = vi.fn(
      (table: Parameters<typeof getTableName>[0], condition?: unknown) => {
        record.joinTables.push(getTableName(table));
        if (condition) {
          record.joinConditions.push(condition);
        }
        return chain;
      },
    );
    chain.where = vi.fn((condition?: unknown) => {
      if (condition) {
        record.conditions.push(condition);
      }

      return makeThenable(record.rows, {
        limit: vi.fn((limit: number) => {
          record.limitCalls.push(limit);
          return Promise.resolve(record.rows);
        }),
      });
    });

    return chain;
  });

  const insert = vi.fn((table: unknown) => ({
    values: vi.fn((values: unknown) => {
      inserts.push({ table, values });

      if (table === attendanceAlerts) {
        const rule = (values as { rule: AttendanceAlertRule }).rule;
        const conflicted = options.conflictRules?.has(rule) ?? false;

        return {
          onConflictDoNothing: vi.fn(() => ({
            returning: vi
              .fn()
              .mockResolvedValue(conflicted ? [] : [{ id: `${rule}-alert-id` }]),
          })),
        };
      }

      return Promise.resolve([]);
    }),
  }));

  return { tx: { select, insert }, records, inserts };
}

type Tx = Parameters<typeof evaluateStudentAbsenceAlertsInTransaction>[0];

function paramsOfRecord(record: SelectRecord | undefined): unknown[] {
  return [...(record?.joinConditions ?? []), ...(record?.conditions ?? [])].flatMap(
    (condition) => paramsOf(condition),
  );
}

const studentRow = {
  id: STUDENT_ID,
  name: "Sara Khan",
  admissionNumber: "ADM-2026-0001",
  classId: CLASS_ID,
  sectionId: SECTION_ID,
};
const recipientRow = {
  userId: TEACHER_USER_ID,
  name: "Class Teacher",
};
const schoolRow = {
  workingDays: [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
  ],
};

function setup(
  attendance: Array<{ date: string; status: string }>,
  options: {
    student?: unknown[];
    recipient?: unknown[];
    school?: unknown[];
    holidays?: unknown[];
    conflictRules?: ReadonlySet<AttendanceAlertRule>;
  } = {},
) {
  return createTx(
    [
      options.student ?? [studentRow],
      options.recipient ?? [recipientRow],
      options.school ?? [schoolRow],
      options.holidays ?? [],
      attendance,
    ],
    { conflictRules: options.conflictRules },
  );
}

describe("student absence alert engine", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("short-circuits invalid identifiers and dates without database access", async () => {
    const { tx, records, inserts } = createTx([]);
    const scopedTx = tx as unknown as Tx;

    await expect(
      evaluateStudentAbsenceAlertsInTransaction(scopedTx, {
        schoolId: "bad-school",
        studentId: STUDENT_ID,
        date: DATE,
      }),
    ).resolves.toEqual([]);
    await expect(
      evaluateStudentAbsenceAlertsInTransaction(scopedTx, {
        schoolId: SCHOOL_ID,
        studentId: "bad-student",
        date: DATE,
      }),
    ).resolves.toEqual([]);
    await expect(
      evaluateStudentAbsenceAlertsInTransaction(scopedTx, {
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        date: "2026-02-30",
      }),
    ).resolves.toEqual([]);
    expect(records).toHaveLength(0);
    expect(inserts).toHaveLength(0);

    await expect(
      evaluateStudentAbsenceAlerts({
        schoolId: "bad-school",
        studentId: STUDENT_ID,
        date: DATE,
      }),
    ).resolves.toEqual([]);
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("stops when the student, class teacher recipient, or active school is missing", async () => {
    const noStudent = createTx([[]]);
    await expect(
      evaluateStudentAbsenceAlertsInTransaction(noStudent.tx as unknown as Tx, {
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        date: DATE,
      }),
    ).resolves.toEqual([]);
    expect(noStudent.records).toHaveLength(1);
    expect(noStudent.inserts).toHaveLength(0);

    const noRecipient = createTx([[studentRow], []]);
    await expect(
      evaluateStudentAbsenceAlertsInTransaction(
        noRecipient.tx as unknown as Tx,
        { schoolId: SCHOOL_ID, studentId: STUDENT_ID, date: DATE },
      ),
    ).resolves.toEqual([]);
    expect(noRecipient.records).toHaveLength(2);
    expect(noRecipient.inserts).toHaveLength(0);

    const noSchool = createTx([[studentRow], [recipientRow], []]);
    await expect(
      evaluateStudentAbsenceAlertsInTransaction(
        noSchool.tx as unknown as Tx,
        { schoolId: SCHOOL_ID, studentId: STUDENT_ID, date: DATE },
      ),
    ).resolves.toEqual([]);
    expect(noSchool.records).toHaveLength(3);
    expect(noSchool.inserts).toHaveLength(0);
  });

  it("scopes student, assigned class teacher, school, holiday, and attendance queries to the active school", async () => {
    const { tx, records } = setup([
      { date: DATE, status: "present" },
    ]);

    await expect(
      evaluateStudentAbsenceAlertsInTransaction(tx as unknown as Tx, {
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        date: DATE,
      }),
    ).resolves.toEqual([]);

    expect(records).toHaveLength(5);
    expect(records[0]?.fromTable).toBe("students");
    expect(records[0]?.joinTables).toEqual(["users"]);
    expect(records[0]?.limitCalls).toEqual([1]);

    expect(records[1]?.fromTable).toBe("class_assignments");
    expect(records[1]?.joinTables).toEqual([
      "teachers",
      "absence_alert_recipient_users",
    ]);
    expect(records[1]?.limitCalls).toEqual([1]);

    expect(records[2]?.fromTable).toBe("schools");
    expect(records[2]?.limitCalls).toEqual([1]);

    expect(records[3]?.fromTable).toBe("school_holidays");
    expect(records[4]?.fromTable).toBe("student_attendance");

    const studentParams = paramsOfRecord(records[0]);
    expect(studentParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID]),
    );
    expect(studentParams).not.toContain(OTHER_SCHOOL_ID);

    const recipientParams = paramsOfRecord(records[1]);
    expect(recipientParams).toEqual(
      expect.arrayContaining([
        SCHOOL_ID,
        CLASS_ID,
        SECTION_ID,
        true,
      ]),
    );
    expect(recipientParams).not.toContain(OTHER_SCHOOL_ID);

    const schoolParams = paramsOfRecord(records[2]);
    expect(schoolParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, "active"]),
    );
    expect(schoolParams).not.toContain(OTHER_SCHOOL_ID);

    const holidayParams = paramsOfRecord(records[3]);
    expect(holidayParams).toContain(SCHOOL_ID);
    expect(holidayParams).not.toContain(OTHER_SCHOOL_ID);

    const attendanceParams = paramsOfRecord(records[4]);
    expect(attendanceParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_ID, DATE]),
    );
    expect(attendanceParams).not.toContain(OTHER_SCHOOL_ID);
  });

  it("does not evaluate or alert on weekends or configured school holidays", async () => {
    const weekend = setup([], { holidays: [] });
    await expect(
      evaluateStudentAbsenceAlertsInTransaction(weekend.tx as unknown as Tx, {
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        date: "2026-09-12",
      }),
    ).resolves.toEqual([]);
    expect(weekend.records).toHaveLength(4);
    expect(weekend.inserts).toHaveLength(0);

    const holidayContext = createTx([
      [studentRow],
      [recipientRow],
      [schoolRow],
      [{ date: "2026-09-15" }],
    ]);
    await expect(
      evaluateStudentAbsenceAlertsInTransaction(
        holidayContext.tx as unknown as Tx,
        {
          schoolId: SCHOOL_ID,
          studentId: STUDENT_ID,
          date: "2026-09-15",
        },
      ),
    ).resolves.toEqual([]);
    expect(holidayContext.records).toHaveLength(4);
    expect(holidayContext.inserts).toHaveLength(0);
  });

  it("ignores present days and single absences below both thresholds", async () => {
    const present = setup([{ date: DATE, status: "present" }]);
    await expect(
      evaluateStudentAbsenceAlertsInTransaction(
        present.tx as unknown as Tx,
        {
          schoolId: SCHOOL_ID,
          studentId: STUDENT_ID,
          date: DATE,
        },
      ),
    ).resolves.toEqual([]);
    expect(present.inserts).toHaveLength(0);

    const single = setup([
      { date: "2026-09-11", status: "absent" },
      { date: DATE, status: "present" },
    ]);
    await expect(
      evaluateStudentAbsenceAlertsInTransaction(
        single.tx as unknown as Tx,
        {
          schoolId: SCHOOL_ID,
          studentId: STUDENT_ID,
          date: DATE,
        },
      ),
    ).resolves.toEqual([]);
    expect(single.inserts).toHaveLength(0);

    const twoInMonth = setup([
      { date: "2026-09-02", status: "absent" },
      { date: DATE, status: "absent" },
    ]);
    await expect(
      evaluateStudentAbsenceAlertsInTransaction(
        twoInMonth.tx as unknown as Tx,
        {
          schoolId: SCHOOL_ID,
          studentId: STUDENT_ID,
          date: DATE,
        },
      ),
    ).resolves.toEqual([]);
    expect(twoInMonth.inserts).toHaveLength(0);
  });

  it("creates a consecutive absence alert after 2 consecutive expected school days", async () => {
    const { tx, inserts } = setup([
      { date: "2026-09-11", status: "absent" },
      { date: DATE, status: "absent" },
    ]);

    const result = await evaluateStudentAbsenceAlertsInTransaction(
      tx as unknown as Tx,
      {
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        date: DATE,
        actorId: ACTOR_ID,
      },
    );

    expect(result).toEqual([
      {
        id: "consecutive-alert-id",
        rule: "consecutive",
        month: "2026-09",
        threshold: 2,
        absenceCount: 2,
        triggerDate: DATE,
        recipientUserId: TEACHER_USER_ID,
        recipientName: "Class Teacher",
        studentId: STUDENT_ID,
        studentName: "Sara Khan",
      },
    ]);

    expect(inserts).toHaveLength(2);
    expect(inserts[0]?.table).toBe(attendanceAlerts);
    expect(inserts[0]?.values).toEqual({
      schoolId: SCHOOL_ID,
      studentId: STUDENT_ID,
      recipientUserId: TEACHER_USER_ID,
      classId: CLASS_ID,
      sectionId: SECTION_ID,
      rule: "consecutive",
      month: "2026-09",
      threshold: 2,
      absenceCount: 2,
      triggerDate: DATE,
    });
    expect(inserts[1]?.table).toBe(auditLogs);
    expect(inserts[1]?.values).toMatchObject({
      schoolId: SCHOOL_ID,
      actorId: ACTOR_ID,
      action: "attendance.absence_alert.created",
      entityType: "attendance_alert",
      entityId: "consecutive-alert-id",
      metadata: expect.objectContaining({
        alertId: "consecutive-alert-id",
        studentId: STUDENT_ID,
        studentName: "Sara Khan",
        admissionNumber: "ADM-2026-0001",
        classId: CLASS_ID,
        sectionId: SECTION_ID,
        recipientUserId: TEACHER_USER_ID,
        recipientName: "Class Teacher",
        rule: "consecutive",
        month: "2026-09",
        threshold: 2,
        absenceCount: 2,
        triggerDate: DATE,
      }),
    });
  });

  it("counts consecutive absences across weekends and school holidays", async () => {
    const { tx, inserts } = setup(
      [
        { date: "2026-09-14", status: "absent" },
        { date: "2026-09-15", status: "absent" },
        { date: "2026-09-16", status: "absent" },
      ],
      { holidays: [{ date: "2026-09-15" }] },
    );

    const result = await evaluateStudentAbsenceAlertsInTransaction(
      tx as unknown as Tx,
      {
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        date: "2026-09-16",
      },
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      rule: "consecutive",
      absenceCount: 2,
      triggerDate: "2026-09-16",
    });
    const alertInsert = inserts.find(
      (record) => record.table === attendanceAlerts,
    );
    expect(alertInsert?.values).toMatchObject({
      rule: "consecutive",
      absenceCount: 2,
      threshold: 2,
    });
  });

  it("treats unmarked expected school days as gaps and never counts them as absences", async () => {
    const { tx, inserts } = setup([
      { date: "2026-09-10", status: "absent" },
      // 2026-09-11 (Friday) is an expected school day but has no attendance row.
      { date: DATE, status: "absent" },
    ]);

    const result = await evaluateStudentAbsenceAlertsInTransaction(
      tx as unknown as Tx,
      {
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        date: DATE,
      },
    );

    expect(result).toEqual([]);
    expect(inserts).toHaveLength(0);
  });

  it("creates a monthly alert for 3 absences in the same month even when not consecutive", async () => {
    const { tx, inserts } = setup(
      [
        { date: "2026-09-02", status: "absent" },
        { date: "2026-09-04", status: "absent" },
        { date: "2026-09-12", status: "absent" },
        { date: "2026-09-14", status: "present" },
        { date: "2026-09-15", status: "absent" },
        { date: "2026-09-16", status: "absent" },
      ],
      { holidays: [{ date: "2026-09-15" }] },
    );

    const result = await evaluateStudentAbsenceAlertsInTransaction(
      tx as unknown as Tx,
      {
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        date: "2026-09-16",
      },
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: "monthly-alert-id",
      rule: "monthly",
      threshold: 3,
      absenceCount: 3,
      month: "2026-09",
      triggerDate: "2026-09-16",
    });
    const alertInserts = inserts.filter(
      (record) => record.table === attendanceAlerts,
    );
    expect(alertInserts).toHaveLength(1);
    expect(alertInserts[0]?.values).toMatchObject({
      rule: "monthly",
      threshold: 3,
      absenceCount: 3,
    });
    const auditInserts = inserts.filter(
      (record) => record.table === auditLogs,
    );
    expect(auditInserts).toHaveLength(1);
  });

  it("creates separate consecutive and monthly alerts when both thresholds are reached", async () => {
    const { tx, inserts } = setup(
      [
        { date: "2026-09-02", status: "absent" },
        { date: "2026-09-14", status: "absent" },
        { date: "2026-09-15", status: "absent" },
        { date: "2026-09-16", status: "absent" },
      ],
      { holidays: [{ date: "2026-09-15" }] },
    );

    const result = await evaluateStudentAbsenceAlertsInTransaction(
      tx as unknown as Tx,
      {
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        date: "2026-09-16",
      },
    );

    expect(result.map((alert) => alert.rule)).toEqual([
      "consecutive",
      "monthly",
    ]);
    expect(result[0]?.absenceCount).toBe(2);
    expect(result[1]?.absenceCount).toBe(3);
    expect(
      inserts
        .filter((record) => record.table === attendanceAlerts)
        .map((record) => (record.values as { rule: string }).rule),
    ).toEqual(["consecutive", "monthly"]);
    expect(
      inserts.filter((record) => record.table === auditLogs),
    ).toHaveLength(2);
  });

  it("suppresses duplicate alerts per student, rule, and month while allowing the other rule", async () => {
    const duplicateConsecutive = setup(
      [
        { date: "2026-09-02", status: "absent" },
        { date: "2026-09-14", status: "absent" },
        { date: "2026-09-15", status: "absent" },
        { date: "2026-09-16", status: "absent" },
      ],
      {
        holidays: [{ date: "2026-09-15" }],
        conflictRules: new Set<AttendanceAlertRule>(["consecutive"]),
      },
    );

    const partialResult = await evaluateStudentAbsenceAlertsInTransaction(
      duplicateConsecutive.tx as unknown as Tx,
      {
        schoolId: SCHOOL_ID,
        studentId: STUDENT_ID,
        date: "2026-09-16",
      },
    );

    expect(partialResult.map((alert) => alert.rule)).toEqual(["monthly"]);
    expect(
      duplicateConsecutive.inserts.filter(
        (record) => record.table === auditLogs,
      ),
    ).toHaveLength(1);

    const bothDuplicate = setup([{ date: DATE, status: "absent" }], {
      conflictRules: new Set<AttendanceAlertRule>([
        "consecutive",
        "monthly",
      ]),
    });

    await expect(
      evaluateStudentAbsenceAlertsInTransaction(
        bothDuplicate.tx as unknown as Tx,
        {
          schoolId: SCHOOL_ID,
          studentId: STUDENT_ID,
          date: DATE,
        },
      ),
    ).resolves.toEqual([]);
    expect(
      bothDuplicate.inserts.filter((record) => record.table === auditLogs),
    ).toHaveLength(0);
  });
});
