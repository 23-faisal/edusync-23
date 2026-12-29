import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());
const getAttendanceReportSections = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

vi.mock("@/lib/attendance/report-queries", () => ({
  getAttendanceReportSections,
}));

import {
  createEmptyAttendanceCounts,
  getParentChildrenAttendanceStatistics,
  getPlatformAttendanceStatistics,
  getSchoolAttendanceStatistics,
  getStudentOwnAttendanceStatistics,
  mergeAttendanceCounts,
  summarizeAttendanceCountRows,
} from "@/lib/attendance/statistics";
import type { UserRole } from "@/lib/db/schema/auth";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const PARENT_USER_ID = "44444444-4444-4444-8444-444444444444";
const SECTION_ID = "55555555-5555-4555-8555-555555555555";
const STUDENT_A = "66666666-6666-4666-8666-666666666666";
const STUDENT_B = "77777777-7777-4777-8777-777777777777";
const SCHOOL_B = "88888888-8888-4888-8888-888888888888";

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
  groupByCalls: number;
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
      groupByCalls: 0,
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
    chain.groupBy = vi.fn(() => {
      record.groupByCalls += 1;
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

describe("attendance statistics helpers", () => {
  it("summarizes status count rows and merges summaries with present rates", () => {
    expect(createEmptyAttendanceCounts()).toEqual({
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      attendanceRate: 0,
    });

    expect(
      summarizeAttendanceCountRows([
        { status: "present", value: 7 },
        { status: "absent", value: "2" },
        { status: "late", value: 1 },
        { status: "excused", value: null },
        { status: "unknown", value: 99 },
      ]),
    ).toEqual({
      total: 10,
      present: 7,
      absent: 2,
      late: 1,
      excused: 0,
      attendanceRate: 70,
    });

    expect(
      mergeAttendanceCounts([
        createEmptyAttendanceCounts(),
        {
          total: 3,
          present: 2,
          absent: 1,
          late: 0,
          excused: 0,
          attendanceRate: 66.7,
        },
        {
          total: 3,
          present: 1,
          absent: 0,
          late: 2,
          excused: 0,
          attendanceRate: 33.3,
        },
      ]),
    ).toEqual({
      total: 6,
      present: 3,
      absent: 1,
      late: 2,
      excused: 0,
      attendanceRate: 50,
    });
  });
});

describe("school attendance statistics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getAttendanceReportSections.mockResolvedValue([]);
  });

  it("short-circuits invalid identifiers and non-staff roles without querying", async () => {
    await expect(
      getSchoolAttendanceStatistics("bad-school", actor("admin")),
    ).resolves.toEqual({
      student: createEmptyAttendanceCounts(),
      staff: createEmptyAttendanceCounts(),
    });

    for (const role of [
      "student",
      "parent",
    ] as const satisfies readonly UserRole[]) {
      await expect(
        getSchoolAttendanceStatistics(SCHOOL_ID, actor(role)),
      ).resolves.toEqual({
        student: createEmptyAttendanceCounts(),
        staff: createEmptyAttendanceCounts(),
      });
    }

    await expect(
      getSchoolAttendanceStatistics(
        SCHOOL_ID,
        actor("class_teacher", "bad-user"),
      ),
    ).resolves.toEqual({
      student: createEmptyAttendanceCounts(),
      staff: createEmptyAttendanceCounts(),
    });
    await expect(
      getStudentOwnAttendanceStatistics("bad-school", USER_ID),
    ).resolves.toEqual(createEmptyAttendanceCounts());
    await expect(
      getStudentOwnAttendanceStatistics(SCHOOL_ID, "bad-user"),
    ).resolves.toEqual(createEmptyAttendanceCounts());
    await expect(
      getParentChildrenAttendanceStatistics("bad-school", PARENT_USER_ID),
    ).resolves.toEqual({
      totals: createEmptyAttendanceCounts(),
      children: [],
    });
    await expect(
      getParentChildrenAttendanceStatistics(SCHOOL_ID, "bad-user"),
    ).resolves.toEqual({
      totals: createEmptyAttendanceCounts(),
      children: [],
    });

    expect(dbSelect).not.toHaveBeenCalled();
    expect(getAttendanceReportSections).not.toHaveBeenCalled();
  });

  it.each(["admin", "accounts", "super_admin"] as const)(
    "returns school-wide student and staff statistics for %s",
    async (role) => {
      const records = setupSelects([
        [
          { status: "present", value: 8 },
          { status: "absent", value: 2 },
        ],
        [
          { status: "present", value: 3 },
          { status: "late", value: 1 },
        ],
      ]);

      const result = await getSchoolAttendanceStatistics(
        SCHOOL_ID,
        actor(role),
      );

      expect(result).toEqual({
        student: {
          total: 10,
          present: 8,
          absent: 2,
          late: 0,
          excused: 0,
          attendanceRate: 80,
        },
        staff: {
          total: 4,
          present: 3,
          absent: 0,
          late: 1,
          excused: 0,
          attendanceRate: 75,
        },
      });
      expect(getAttendanceReportSections).not.toHaveBeenCalled();
      expect(records).toHaveLength(2);
      expect(records[0]?.fromTable).toBe("student_attendance");
      expect(records[1]?.fromTable).toBe("staff_attendance");
      expect(records[0]?.groupByCalls).toBe(1);
      expect(records[1]?.groupByCalls).toBe(1);
      for (const record of records) {
        const params = conditionParams(record);
        expect(params).toContain(SCHOOL_ID);
        expect(params).not.toContain(OTHER_SCHOOL_ID);
      }
    },
  );

  it.each(["class_teacher", "teacher"] as const)(
    "restricts %s student statistics to assigned sections and staff statistics to self",
    async (role) => {
      getAttendanceReportSections.mockResolvedValueOnce([
        { id: SECTION_ID },
      ]);
      const records = setupSelects([
        [{ status: "present", value: 4 }],
        [{ status: "absent", value: 1 }],
      ]);

      const result = await getSchoolAttendanceStatistics(
        SCHOOL_ID,
        actor(role),
      );

      expect(getAttendanceReportSections).toHaveBeenCalledWith(
        SCHOOL_ID,
        actor(role),
      );
      expect(result.student).toMatchObject({
        total: 4,
        present: 4,
        attendanceRate: 100,
      });
      expect(result.staff).toMatchObject({
        total: 1,
        absent: 1,
        attendanceRate: 0,
      });

      const studentParams = conditionParams(records[0]!);
      expect(studentParams).toEqual(
        expect.arrayContaining([SCHOOL_ID, SECTION_ID]),
      );
      expect(studentParams).not.toContain(OTHER_SCHOOL_ID);

      const staffParams = conditionParams(records[1]!);
      expect(staffParams).toEqual(
        expect.arrayContaining([SCHOOL_ID, USER_ID]),
      );
      expect(staffParams).not.toContain(OTHER_SCHOOL_ID);
    },
  );

  it("returns zero student statistics but still includes self staff statistics when no sections are assigned", async () => {
    getAttendanceReportSections.mockResolvedValueOnce([]);
    const records = setupSelects([[{ status: "present", value: 2 }]]);

    const result = await getSchoolAttendanceStatistics(
      SCHOOL_ID,
      actor("teacher"),
    );

    expect(result.student).toEqual(createEmptyAttendanceCounts());
    expect(result.staff).toMatchObject({
      total: 2,
      present: 2,
      attendanceRate: 100,
    });
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("staff_attendance");
  });
});

describe("personal attendance statistics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns own-only student attendance statistics scoped by user and school", async () => {
    const records = setupSelects([
      [
        { status: "present", value: 5 },
        { status: "absent", value: 1 },
      ],
    ]);

    const result = await getStudentOwnAttendanceStatistics(
      SCHOOL_ID,
      USER_ID,
    );

    expect(result).toEqual({
      total: 6,
      present: 5,
      absent: 1,
      late: 0,
      excused: 0,
      attendanceRate: 83.3,
    });
    expect(records).toHaveLength(1);
    expect(records[0]?.fromTable).toBe("student_attendance");
    expect(records[0]?.joinTables).toEqual(["students"]);
    expect(records[0]?.groupByCalls).toBe(1);
    const params = conditionParams(records[0]!);
    expect(params).toEqual(expect.arrayContaining([SCHOOL_ID, USER_ID]));
    expect(params).not.toContain(OTHER_SCHOOL_ID);
  });

  it("returns linked-child attendance statistics and totals for a parent", async () => {
    const records = setupSelects([
      [
        {
          studentId: STUDENT_A,
          studentName: "Sara Khan",
          admissionNumber: "ADM-2026-0001",
          className: "Grade 1",
          sectionName: "A",
        },
        {
          studentId: STUDENT_B,
          studentName: "Omar Khan",
          admissionNumber: "ADM-2026-0002",
          className: "Grade 2",
          sectionName: "B",
        },
      ],
      [
        { studentId: STUDENT_A, status: "present", value: 3 },
        { studentId: STUDENT_A, status: "absent", value: 1 },
        { studentId: STUDENT_B, status: "late", value: 1 },
      ],
    ]);

    const result = await getParentChildrenAttendanceStatistics(
      SCHOOL_ID,
      PARENT_USER_ID,
    );

    expect(result.children).toEqual([
      {
        studentId: STUDENT_A,
        studentName: "Sara Khan",
        admissionNumber: "ADM-2026-0001",
        className: "Grade 1",
        sectionName: "A",
        summary: {
          total: 4,
          present: 3,
          absent: 1,
          late: 0,
          excused: 0,
          attendanceRate: 75,
        },
      },
      {
        studentId: STUDENT_B,
        studentName: "Omar Khan",
        admissionNumber: "ADM-2026-0002",
        className: "Grade 2",
        sectionName: "B",
        summary: {
          total: 1,
          present: 0,
          absent: 0,
          late: 1,
          excused: 0,
          attendanceRate: 0,
        },
      },
    ]);
    expect(result.totals).toEqual({
      total: 5,
      present: 3,
      absent: 1,
      late: 1,
      excused: 0,
      attendanceRate: 60,
    });

    expect(records).toHaveLength(2);
    expect(records[0]?.fromTable).toBe("parents");
    expect(records[0]?.joinTables).toEqual([
      "student_parents",
      "students",
      "users",
      "classes",
      "sections",
    ]);
    const childParams = conditionParams(records[0]!);
    expect(childParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, PARENT_USER_ID]),
    );
    expect(childParams).not.toContain(OTHER_SCHOOL_ID);

    expect(records[1]?.fromTable).toBe("student_attendance");
    expect(records[1]?.groupByCalls).toBe(1);
    const attendanceParams = conditionParams(records[1]!);
    expect(attendanceParams).toEqual(
      expect.arrayContaining([SCHOOL_ID, STUDENT_A, STUDENT_B]),
    );
    expect(attendanceParams).not.toContain(OTHER_SCHOOL_ID);
  });

  it("returns an empty parent summary without querying attendance when no children are linked", async () => {
    const records = setupSelects([[]]);

    await expect(
      getParentChildrenAttendanceStatistics(SCHOOL_ID, PARENT_USER_ID),
    ).resolves.toEqual({
      totals: createEmptyAttendanceCounts(),
      children: [],
    });
    expect(records).toHaveLength(1);
  });
});

describe("platform attendance statistics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("aggregates attendance across all schools", async () => {
    const records = setupSelects([
      [
        {
          id: SCHOOL_ID,
          name: "EduSync 23 Demo School",
          code: "EDUSYNC23",
          status: "active",
        },
        {
          id: SCHOOL_B,
          name: "Greenwood School",
          code: "GREENWOOD",
          status: "active",
        },
      ],
      [
        { schoolId: SCHOOL_ID, status: "present", value: 6 },
        { schoolId: SCHOOL_ID, status: "absent", value: 2 },
        { schoolId: SCHOOL_B, status: "present", value: 4 },
      ],
      [
        { schoolId: SCHOOL_ID, status: "present", value: 5 },
        { schoolId: SCHOOL_ID, status: "late", value: 1 },
        { schoolId: SCHOOL_B, status: "absent", value: 1 },
      ],
    ]);

    const result = await getPlatformAttendanceStatistics();

    expect(result.schools).toEqual([
      {
        schoolId: SCHOOL_ID,
        schoolName: "EduSync 23 Demo School",
        schoolCode: "EDUSYNC23",
        schoolStatus: "active",
        student: {
          total: 8,
          present: 6,
          absent: 2,
          late: 0,
          excused: 0,
          attendanceRate: 75,
        },
        staff: {
          total: 6,
          present: 5,
          absent: 0,
          late: 1,
          excused: 0,
          attendanceRate: 83.3,
        },
      },
      {
        schoolId: SCHOOL_B,
        schoolName: "Greenwood School",
        schoolCode: "GREENWOOD",
        schoolStatus: "active",
        student: {
          total: 4,
          present: 4,
          absent: 0,
          late: 0,
          excused: 0,
          attendanceRate: 100,
        },
        staff: {
          total: 1,
          present: 0,
          absent: 1,
          late: 0,
          excused: 0,
          attendanceRate: 0,
        },
      },
    ]);
    expect(result.totals).toEqual({
      schools: 2,
      student: {
        total: 12,
        present: 10,
        absent: 2,
        late: 0,
        excused: 0,
        attendanceRate: 83.3,
      },
      staff: {
        total: 7,
        present: 5,
        absent: 1,
        late: 1,
        excused: 0,
        attendanceRate: 71.4,
      },
    });

    expect(records).toHaveLength(3);
    expect(records[0]?.fromTable).toBe("schools");
    expect(records[0]?.orderByCalls).toBe(1);
    expect(records[1]?.fromTable).toBe("student_attendance");
    expect(records[1]?.groupByCalls).toBe(1);
    expect(records[2]?.fromTable).toBe("staff_attendance");
    expect(records[2]?.groupByCalls).toBe(1);
  });

  it("returns empty platform totals when no schools exist", async () => {
    const records = setupSelects([[]]);

    await expect(getPlatformAttendanceStatistics()).resolves.toEqual({
      totals: {
        schools: 0,
        student: createEmptyAttendanceCounts(),
        staff: createEmptyAttendanceCounts(),
      },
      schools: [],
    });
    expect(records).toHaveLength(1);
  });
});
