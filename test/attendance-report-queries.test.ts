import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import {
  getAttendanceReportSections,
  getAttendanceReportStudents,
  getStaffAttendanceReport,
  getStudentAttendanceReport,
  summarizeAttendanceStatuses,
} from "@/lib/attendance/report-queries";
import type { UserRole } from "@/lib/db/schema/auth";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_USER_ID = "44444444-4444-4444-8444-444444444444";
const CLASS_ID = "55555555-5555-4555-8555-555555555555";
const SECTION_ID = "66666666-6666-4666-8666-666666666666";
const STUDENT_ID = "77777777-7777-4777-8777-777777777777";
const DATE = "2026-09-14";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

type QueryRecord = {
  fromTable: string | null;
  joinTables: string[];
  joinConditions: unknown[];
  conditions: unknown[];
  orderByCalls: number;
  limitCalls: number[];
};

function conditionParams(record: QueryRecord): unknown[] {
  return [...record.joinConditions, ...record.conditions].flatMap(
    (condition) => paramsOf(condition),
  );
}

function setupSelects(results: unknown[][]) {
  const queue = [...results];
  const records: QueryRecord[] = [];

  dbSelect.mockImplementation(() => {
    const record: QueryRecord = {
      fromTable: null,
      joinTables: [],
      joinConditions: [],
      conditions: [],
      orderByCalls: 0,
      limitCalls: [],
    };
    records.push(record);
    const rows = queue.shift() ?? [];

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
    chain.leftJoin = vi.fn(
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
      return chain;
    });
    chain.orderBy = vi.fn(() => {
      record.orderByCalls += 1;
      return chain;
    });
    chain.limit = vi.fn((limit: number) => {
      record.limitCalls.push(limit);
      return Promise.resolve(rows);
    });
    chain.then = (
      resolve: (value: unknown) => void,
      reject: (reason: unknown) => void,
    ) => Promise.resolve(rows).then(resolve, reject);

    return chain;
  });

  return records;
}

function actor(role: UserRole, id = USER_ID) {
  return { id, role };
}

describe("attendance report queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("summarizes attendance statuses", () => {
    expect(
      summarizeAttendanceStatuses([
        { status: "present" },
        { status: "present" },
        { status: "absent" },
        { status: "late" },
        { status: "excused" },
      ]),
    ).toEqual({
      total: 5,
      present: 2,
      absent: 1,
      late: 1,
      excused: 1,
    });
  });

  it("short-circuits invalid identifiers and filters without querying", async () => {
    await expect(
      getAttendanceReportSections("bad-school", actor("admin")),
    ).resolves.toEqual([]);
    await expect(
      getAttendanceReportStudents("bad-school", actor("admin")),
    ).resolves.toEqual([]);
    await expect(
      getAttendanceReportStudents(SCHOOL_ID, actor("admin"), {
        classId: "bad-class",
      }),
    ).resolves.toEqual([]);
    await expect(
      getStudentAttendanceReport(SCHOOL_ID, actor("admin"), {
        status: "bad-status" as never,
      }),
    ).resolves.toEqual({
      records: [],
      summary: { total: 0, present: 0, absent: 0, late: 0, excused: 0 },
    });
    await expect(
      getStudentAttendanceReport(SCHOOL_ID, actor("admin"), {
        studentId: "bad-student",
      }),
    ).resolves.toMatchObject({ records: [] });
    await expect(
      getStaffAttendanceReport(SCHOOL_ID, actor("admin"), {
        status: "bad-status" as never,
      }),
    ).resolves.toMatchObject({ records: [] });
    await expect(
      getStaffAttendanceReport("bad-school", actor("admin")),
    ).resolves.toMatchObject({ records: [] });
    expect(dbSelect).not.toHaveBeenCalled();
  });

  it.each(["admin", "super_admin", "accounts"] as const)(
    "returns all active-school sections for %s report scope",
    async (role) => {
      const records = setupSelects([
        [
          {
            id: SECTION_ID,
            classId: CLASS_ID,
            name: "A",
            className: "Grade 1",
            academicSessionName: "2026-2027",
          },
        ],
      ]);

      const result = await getAttendanceReportSections(
        SCHOOL_ID,
        actor(role),
      );

      expect(result).toEqual([
        {
          id: SECTION_ID,
          classId: CLASS_ID,
          name: "A",
          className: "Grade 1",
          academicSessionName: "2026-2027",
        },
      ]);
      expect(records).toHaveLength(1);
      expect(records[0]?.fromTable).toBe("sections");
      expect(records[0]?.joinTables).toEqual([
        "classes",
        "academic_sessions",
      ]);
      const params = conditionParams(records[0]!);
      expect(params).toContain(SCHOOL_ID);
      expect(params).not.toContain(OTHER_SCHOOL_ID);
    },
  );

  it("restricts class teacher report scope to class assignments", async () => {
    const records = setupSelects([
      [
        {
          id: SECTION_ID,
          classId: CLASS_ID,
          name: "A",
          className: "Grade 1",
          academicSessionName: "2026-2027",
        },
      ],
    ]);

    await getAttendanceReportSections(SCHOOL_ID, actor("class_teacher"));

    expect(records).toHaveLength(1);
    expect(records[0]?.joinTables).toEqual([
      "classes",
      "academic_sessions",
      "class_assignments",
      "teachers",
    ]);
    const params = conditionParams(records[0]!);
    expect(params).toEqual(expect.arrayContaining([SCHOOL_ID, USER_ID]));
    expect(params).not.toContain(OTHER_SCHOOL_ID);
  });

  it("restricts teacher report scope to subject assignments and dedupes sections", async () => {
    const records = setupSelects([
      [
        {
          id: SECTION_ID,
          classId: CLASS_ID,
          name: "A",
          className: "Grade 1",
          academicSessionName: "2026-2027",
        },
        {
          id: SECTION_ID,
          classId: CLASS_ID,
          name: "A",
          className: "Grade 1",
          academicSessionName: "2026-2027",
        },
      ],
    ]);

    const result = await getAttendanceReportSections(
      SCHOOL_ID,
      actor("teacher"),
    );

    expect(result).toHaveLength(1);
    expect(records[0]?.joinTables).toEqual([
      "classes",
      "academic_sessions",
      "teacher_assignments",
      "teachers",
    ]);
    const params = conditionParams(records[0]!);
    expect(params).toEqual(expect.arrayContaining([SCHOOL_ID, USER_ID]));
    expect(params).not.toContain(OTHER_SCHOOL_ID);
  });

  it("returns no report scope for student and parent roles", async () => {
    await expect(
      getAttendanceReportSections(SCHOOL_ID, actor("student")),
    ).resolves.toEqual([]);
    await expect(
      getAttendanceReportSections(SCHOOL_ID, actor("parent")),
    ).resolves.toEqual([]);
    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("denies student and parent roles across all report queries without querying", async () => {
    for (const role of ["student", "parent"] as const) {
      await expect(
        getAttendanceReportSections(SCHOOL_ID, actor(role)),
      ).resolves.toEqual([]);
      await expect(
        getAttendanceReportStudents(SCHOOL_ID, actor(role)),
      ).resolves.toEqual([]);
      await expect(
        getStudentAttendanceReport(SCHOOL_ID, actor(role)),
      ).resolves.toEqual({
        records: [],
        summary: { total: 0, present: 0, absent: 0, late: 0, excused: 0 },
      });
      await expect(
        getStaffAttendanceReport(SCHOOL_ID, actor(role)),
      ).resolves.toEqual({
        records: [],
        summary: { total: 0, present: 0, absent: 0, late: 0, excused: 0 },
      });
    }

    expect(dbSelect).not.toHaveBeenCalled();
  });

  it.each(["class_teacher", "teacher"] as const)(
    "returns no report scope when %s has an invalid user id",
    async (role) => {
      await expect(
        getAttendanceReportSections(SCHOOL_ID, actor(role, "bad-user")),
      ).resolves.toEqual([]);
      await expect(
        getAttendanceReportStudents(SCHOOL_ID, actor(role, "bad-user")),
      ).resolves.toEqual([]);
      await expect(
        getStudentAttendanceReport(SCHOOL_ID, actor(role, "bad-user")),
      ).resolves.toEqual({
        records: [],
        summary: { total: 0, present: 0, absent: 0, late: 0, excused: 0 },
      });
      await expect(
        getStaffAttendanceReport(SCHOOL_ID, actor(role, "bad-user")),
      ).resolves.toEqual({
        records: [],
        summary: { total: 0, present: 0, absent: 0, late: 0, excused: 0 },
      });
      expect(dbSelect).not.toHaveBeenCalled();
    },
  );

  it("lists school-scoped report students for full-access roles with filters", async () => {
    const records = setupSelects([
      [
        {
          id: STUDENT_ID,
          name: "Sara Khan",
          admissionNumber: "ADM-2026-0001",
          classId: CLASS_ID,
          sectionId: SECTION_ID,
          className: "Grade 1",
          sectionName: "A",
        },
      ],
    ]);

    const result = await getAttendanceReportStudents(SCHOOL_ID, actor("admin"), {
      classId: CLASS_ID,
      sectionId: SECTION_ID,
    });

    expect(result).toHaveLength(1);
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("students");
    expect(records[0]?.joinTables).toEqual([
      "users",
      "classes",
      "sections",
    ]);
    const params = conditionParams(records[0]!);
    expect(params).toEqual(
      expect.arrayContaining([SCHOOL_ID, CLASS_ID, SECTION_ID]),
    );
    expect(params).not.toContain(OTHER_SCHOOL_ID);
  });

  it("restricts report student options to the user's assigned sections", async () => {
    const records = setupSelects([
      [
        {
          id: SECTION_ID,
          classId: CLASS_ID,
          name: "A",
          className: "Grade 1",
          academicSessionName: "2026-2027",
        },
      ],
      [
        {
          id: STUDENT_ID,
          name: "Sara Khan",
          admissionNumber: "ADM-2026-0001",
          classId: CLASS_ID,
          sectionId: SECTION_ID,
          className: "Grade 1",
          sectionName: "A",
        },
      ],
    ]);

    await getAttendanceReportStudents(SCHOOL_ID, actor("class_teacher"));

    expect(records).toHaveLength(2);
    expect(records[0]?.fromTable).toBe("sections");
    const studentParams = conditionParams(records[1]!);
    expect(studentParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, SECTION_ID]),
    );
    expect(records[1]?.joinTables).toEqual([
      "users",
      "classes",
      "sections",
    ]);
  });

  it("returns no students when a scoped user has no assigned sections", async () => {
    const records = setupSelects([[]]);

    await expect(
      getAttendanceReportStudents(SCHOOL_ID, actor("class_teacher")),
    ).resolves.toEqual([]);
    expect(records).toHaveLength(1);
  });

  it("loads filtered student attendance reports with summary counts", async () => {
    const records = setupSelects([
      [
        {
          id: "attendance-1",
          studentId: STUDENT_ID,
          studentName: "Sara Khan",
          admissionNumber: "ADM-2026-0001",
          classId: CLASS_ID,
          sectionId: SECTION_ID,
          className: "Grade 1",
          sectionName: "A",
          date: DATE,
          status: "absent",
          remarks: "Sick",
          recordedById: USER_ID,
          recordedByName: "Class Teacher",
          updatedAt: new Date("2026-09-14T08:00:00.000Z"),
        },
        {
          id: "attendance-2",
          studentId: STUDENT_ID,
          studentName: "Sara Khan",
          admissionNumber: "ADM-2026-0001",
          classId: CLASS_ID,
          sectionId: SECTION_ID,
          className: "Grade 1",
          sectionName: "A",
          date: "2026-09-15",
          status: "present",
          remarks: null,
          recordedById: USER_ID,
          recordedByName: "Class Teacher",
          updatedAt: new Date("2026-09-15T08:00:00.000Z"),
        },
      ],
    ]);

    const result = await getStudentAttendanceReport(SCHOOL_ID, actor("admin"), {
      fromDate: "2026-09-01",
      toDate: "2026-09-30",
      classId: CLASS_ID,
      sectionId: SECTION_ID,
      studentId: STUDENT_ID,
      status: "absent",
      limit: 1000,
    });

    expect(result.summary).toEqual({
      total: 2,
      present: 1,
      absent: 1,
      late: 0,
      excused: 0,
    });
    expect(result.records[0]?.updatedAt).toBe(
      "2026-09-14T08:00:00.000Z",
    );
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("student_attendance");
    expect(records[0]?.joinTables).toEqual([
      "students",
      "users",
      "classes",
      "sections",
      "report_recorded_by_users",
    ]);
    expect(records[0]?.limitCalls).toEqual([500]);
    const params = conditionParams(records[0]!);
    expect(params).toEqual(
      expect.arrayContaining([
        SCHOOL_ID,
        "2026-09-01",
        "2026-09-30",
        CLASS_ID,
        SECTION_ID,
        STUDENT_ID,
        "absent",
      ]),
    );
    expect(params).not.toContain(OTHER_SCHOOL_ID);
  });

  it("restricts class teacher student report queries to assigned sections", async () => {
    const records = setupSelects([
      [
        {
          id: SECTION_ID,
          classId: CLASS_ID,
          name: "A",
          className: "Grade 1",
          academicSessionName: "2026-2027",
        },
      ],
      [],
    ]);

    const result = await getStudentAttendanceReport(
      SCHOOL_ID,
      actor("class_teacher"),
      {
        fromDate: "invalid-date",
        sectionId: SECTION_ID,
      },
    );

    expect(result.records).toEqual([]);
    expect(records).toHaveLength(2);
    const reportParams = conditionParams(records[1]!);
    expect(reportParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, SECTION_ID]),
    );
    expect(reportParams).not.toContain("invalid-date");
  });

  it("returns no student report rows when scoped user has no assignments", async () => {
    const records = setupSelects([[]]);

    await expect(
      getStudentAttendanceReport(SCHOOL_ID, actor("teacher")),
    ).resolves.toMatchObject({ records: [] });
    expect(records).toHaveLength(1);
  });

  it("loads full-access staff attendance reports with staff and status filters", async () => {
    const records = setupSelects([
      [
        {
          id: "staff-attendance-1",
          staffUserId: OTHER_USER_ID,
          staffName: "Omar Teacher",
          staffUsername: "omar",
          staffRole: "teacher",
          date: DATE,
          status: "late",
          remarks: "Traffic",
          recordedById: USER_ID,
          recordedByName: "Admin User",
          createdAt: new Date("2026-09-14T08:00:00.000Z"),
          updatedAt: new Date("2026-09-14T08:00:00.000Z"),
        },
      ],
    ]);

    const result = await getStaffAttendanceReport(
      SCHOOL_ID,
      actor("accounts"),
      {
        staffUserId: OTHER_USER_ID,
        fromDate: "2026-09-01",
        toDate: "2026-09-30",
        status: "late",
        limit: 25,
      },
    );

    expect(result.summary).toMatchObject({ total: 1, late: 1 });
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("staff_attendance");
    expect(records[0]?.limitCalls).toEqual([25]);
    const params = conditionParams(records[0]!);
    expect(params).toEqual(
      expect.arrayContaining([
        SCHOOL_ID,
        OTHER_USER_ID,
        "2026-09-01",
        "2026-09-30",
        "late",
      ]),
    );
    expect(params).not.toContain(OTHER_SCHOOL_ID);
  });

  it("forces scoped staff report queries to the actor's own records", async () => {
    const records = setupSelects([[]]);

    const result = await getStaffAttendanceReport(
      SCHOOL_ID,
      actor("class_teacher"),
      {
        staffUserId: OTHER_USER_ID,
      },
    );

    expect(result.records).toEqual([]);
    expect(records).toHaveLength(1);
    const params = conditionParams(records[0]!);
    expect(params).toContain(USER_ID);
    expect(params).toContain(SCHOOL_ID);
    expect(params).not.toContain(OTHER_USER_ID);
    expect(params).not.toContain(OTHER_SCHOOL_ID);
  });
});
