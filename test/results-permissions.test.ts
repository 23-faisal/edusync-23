import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it, vi } from "vitest";

import {
  can,
  getGuestPreviewPermissions,
  PERMISSION_DEFINITIONS,
  rolesWithPermission,
  type Permission,
} from "@/lib/auth/permissions";
import { USER_ROLES } from "@/lib/auth/roles";
import type { UserRole } from "@/lib/db/schema/auth";
import {
  canPublishResultSection,
  canViewResultSection,
  getViewableResultClassSections,
  resolveResultsActorScope,
} from "@/lib/results/scope";
import {
  canAccessSchool,
  resolveScopedSchoolId,
  SCHOOL_ACCESS_ERROR_CODES,
  type SchoolActor,
} from "@/lib/schools/access";

const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
const SCHOOL_B = "22222222-2222-4222-8222-222222222222";
const TEACHER_USER_ID = "33333333-3333-4333-8333-333333333333";
const TEACHER_PROFILE_ID = "44444444-4444-4444-8444-444444444444";
const CLASS_A = "55555555-5555-4555-8555-555555555555";
const CLASS_B = "66666666-6666-4666-8666-666666666666";
const SECTION_A = "77777777-7777-4777-8777-777777777777";
const SECTION_B = "88888888-8888-4888-8888-888888888888";

type ResultPermission = Extract<Permission, `result.${string}`>;

const EXPECTED_RESULT_ROLES: Record<
  ResultPermission,
  readonly UserRole[]
> = {
  "result.view": USER_ROLES,
  "result.draft.view": [
    "admin",
    "super_admin",
    "class_teacher",
    "teacher",
  ],
  "result.marks.enter": [
    "admin",
    "super_admin",
    "class_teacher",
    "teacher",
  ],
  "result.publish": ["class_teacher", "admin", "super_admin"],
};

const RESULT_WRITE_PERMISSIONS = [
  "result.marks.enter",
  "result.publish",
] as const satisfies readonly Permission[];

const dialect = new PgDialect();

type ScopeCall = {
  table: string | null;
  params: unknown[];
};

function createScopeExecutor(results: unknown[][]) {
  const queue = [...results];
  const calls: ScopeCall[] = [];

  const select = vi.fn(() => {
    const call: ScopeCall = { table: null, params: [] };
    calls.push(call);
    const rows = queue.shift() ?? [];
    const resolved = Promise.resolve(rows);
    const chain: Record<string, unknown> = {};

    chain.from = vi.fn((table: Parameters<typeof getTableName>[0]) => {
      call.table = getTableName(table);
      return chain;
    });
    chain.where = vi.fn((condition?: unknown) => {
      if (condition) {
        call.params = dialect.sqlToQuery(
          condition as Parameters<PgDialect["sqlToQuery"]>[0],
        ).params;
      }
      return chain;
    });
    chain.limit = vi.fn(() => resolved);
    chain.then = resolved.then.bind(resolved);

    return chain;
  });

  return {
    executor: { select } as unknown as Parameters<
      typeof resolveResultsActorScope
    >[0],
    calls,
  };
}

describe("result permission matrix", () => {
  it.each(
    Object.entries(EXPECTED_RESULT_ROLES) as Array<
      [ResultPermission, readonly UserRole[]]
    >,
  )("grants %s to exactly the intended roles", (permission, expectedRoles) => {
    for (const role of USER_ROLES) {
      expect(can({ role }, permission), `${role}:${permission}`).toBe(
        expectedRoles.includes(role),
      );
    }

    expect([...rolesWithPermission(permission)].sort()).toEqual(
      [...expectedRoles].sort(),
    );
  });

  it("keeps teachers, accounts, students, and parents unable to publish results", () => {
    for (const role of [
      "teacher",
      "accounts",
      "student",
      "parent",
    ] as const) {
      expect(can({ role }, "result.publish"), role).toBe(false);
    }

    expect(
      can({ role: "class_teacher" }, "result.publish"),
    ).toBe(true);
    expect(can({ role: "admin" }, "result.publish")).toBe(true);
    expect(can({ role: "super_admin" }, "result.publish")).toBe(true);
  });

  it("keeps result writes read-only for guest preview mode and learner roles", () => {
    expect(PERMISSION_DEFINITIONS["result.view"].readOnly).toBe(true);
    expect(PERMISSION_DEFINITIONS["result.draft.view"].readOnly).toBe(true);

    for (const permission of RESULT_WRITE_PERMISSIONS) {
      expect(PERMISSION_DEFINITIONS[permission].readOnly, permission).toBe(
        false,
      );

      for (const role of USER_ROLES) {
        expect(
          can({ role, isGuest: true }, permission),
          `${role}:${permission}`,
        ).toBe(false);
      }
    }

    for (const role of ["student", "parent"] as const) {
      expect(can({ role }, "result.view")).toBe(true);
      expect(can({ role }, "result.draft.view")).toBe(false);
      expect(can({ role }, "result.marks.enter")).toBe(false);
      expect(can({ role }, "result.publish")).toBe(false);
    }

    const guestPermissions = getGuestPreviewPermissions();
    expect(guestPermissions).toContain("result.view");
    expect(guestPermissions).toContain("result.draft.view");
    expect(guestPermissions).not.toContain("result.marks.enter");
    expect(guestPermissions).not.toContain("result.publish");
  });
});

describe("result publication actor scope", () => {
  it.each(["admin", "super_admin"] as const)(
    "gives %s school-wide publication scope without querying teacher assignments",
    async (role) => {
      const { executor, calls } = createScopeExecutor([]);

      await expect(
        resolveResultsActorScope(executor, SCHOOL_A, {
          id: TEACHER_USER_ID,
          role,
        }),
      ).resolves.toEqual({ kind: "school", role });
      expect(calls).toHaveLength(0);
    },
  );

  it("separates a class teacher's publishable class section from subject view sections", async () => {
    const { executor, calls } = createScopeExecutor([
      [{ id: TEACHER_PROFILE_ID }],
      [{ classId: CLASS_A, sectionId: SECTION_A }],
      [{ classId: CLASS_B, sectionId: SECTION_B }],
    ]);

    const scope = await resolveResultsActorScope(executor, SCHOOL_A, {
      id: TEACHER_USER_ID,
      role: "class_teacher",
    });

    expect(calls.map((call) => call.table)).toEqual([
      "teachers",
      "class_assignments",
      "teacher_assignments",
    ]);
    for (const call of calls) {
      expect(call.params).toContain(SCHOOL_A);
      expect(call.params).not.toContain(SCHOOL_B);
    }
    expect(calls[0]?.params).toEqual(
      expect.arrayContaining([TEACHER_USER_ID, SCHOOL_A]),
    );
    expect(calls[1]?.params).toEqual(
      expect.arrayContaining([TEACHER_PROFILE_ID, SCHOOL_A]),
    );
    expect(calls[2]?.params).toEqual(
      expect.arrayContaining([TEACHER_PROFILE_ID, SCHOOL_A]),
    );

    expect(scope).toEqual({
      kind: "restricted",
      role: "class_teacher",
      classSections: [{ classId: CLASS_A, sectionId: SECTION_A }],
      subjectSections: [{ classId: CLASS_B, sectionId: SECTION_B }],
    });
    expect(
      canPublishResultSection(scope, {
        classId: CLASS_A,
        sectionId: SECTION_A,
      }),
    ).toBe(true);
    expect(
      canPublishResultSection(scope, {
        classId: CLASS_B,
        sectionId: SECTION_B,
      }),
    ).toBe(false);
    expect(
      canPublishResultSection(scope, {
        classId: CLASS_A,
        sectionId: SECTION_B,
      }),
    ).toBe(false);
    expect(
      canViewResultSection(scope, {
        classId: CLASS_A,
        sectionId: SECTION_A,
      }),
    ).toBe(true);
    expect(
      canViewResultSection(scope, {
        classId: CLASS_B,
        sectionId: SECTION_B,
      }),
    ).toBe(true);
    expect(getViewableResultClassSections(scope)).toEqual([
      { classId: CLASS_A, sectionId: SECTION_A },
      { classId: CLASS_B, sectionId: SECTION_B },
    ]);
  });

  it("blocks publication for a class teacher assigned only as a subject teacher", async () => {
    const { executor } = createScopeExecutor([
      [{ id: TEACHER_PROFILE_ID }],
      [],
      [{ classId: CLASS_A, sectionId: SECTION_A }],
    ]);

    const scope = await resolveResultsActorScope(executor, SCHOOL_A, {
      id: TEACHER_USER_ID,
      role: "class_teacher",
    });

    expect(scope).toEqual({
      kind: "restricted",
      role: "class_teacher",
      classSections: [],
      subjectSections: [{ classId: CLASS_A, sectionId: SECTION_A }],
    });
    expect(
      canPublishResultSection(scope, {
        classId: CLASS_A,
        sectionId: SECTION_A,
      }),
    ).toBe(false);
    expect(
      canViewResultSection(scope, {
        classId: CLASS_A,
        sectionId: SECTION_A,
      }),
    ).toBe(true);
  });

  it("never lets a teacher role publish even if class assignment rows exist", async () => {
    const { executor, calls } = createScopeExecutor([
      [{ id: TEACHER_PROFILE_ID }],
      [{ classId: CLASS_A, sectionId: SECTION_A }],
      [{ classId: CLASS_A, sectionId: SECTION_A }],
    ]);

    const scope = await resolveResultsActorScope(executor, SCHOOL_A, {
      id: TEACHER_USER_ID,
      role: "teacher",
    });

    expect(calls).toHaveLength(3);
    expect(scope).toEqual({
      kind: "restricted",
      role: "teacher",
      classSections: [],
      subjectSections: [{ classId: CLASS_A, sectionId: SECTION_A }],
    });
    expect(
      canPublishResultSection(scope, {
        classId: CLASS_A,
        sectionId: SECTION_A,
      }),
    ).toBe(false);
    expect(
      canViewResultSection(scope, {
        classId: CLASS_A,
        sectionId: SECTION_A,
      }),
    ).toBe(true);
  });

  it.each(["accounts", "student", "parent"] as const)(
    "returns an empty restricted scope for %s without querying",
    async (role) => {
      const { executor, calls } = createScopeExecutor([]);

      await expect(
        resolveResultsActorScope(executor, SCHOOL_A, {
          id: TEACHER_USER_ID,
          role,
        }),
      ).resolves.toEqual({
        kind: "restricted",
        role,
        classSections: [],
        subjectSections: [],
      });
      expect(calls).toHaveLength(0);
    },
  );

  it("returns an empty scope for invalid teacher identifiers or missing staff profiles", async () => {
    const invalid = createScopeExecutor([]);

    await expect(
      resolveResultsActorScope(invalid.executor, SCHOOL_A, {
        id: "not-a-uuid",
        role: "class_teacher",
      }),
    ).resolves.toEqual({
      kind: "restricted",
      role: "class_teacher",
      classSections: [],
      subjectSections: [],
    });
    expect(invalid.calls).toHaveLength(0);

    const missingProfile = createScopeExecutor([[]]);

    await expect(
      resolveResultsActorScope(missingProfile.executor, SCHOOL_A, {
        id: TEACHER_USER_ID,
        role: "teacher",
      }),
    ).resolves.toEqual({
      kind: "restricted",
      role: "teacher",
      classSections: [],
      subjectSections: [],
    });
    expect(missingProfile.calls.map((call) => call.table)).toEqual([
      "teachers",
    ]);
  });
});

describe("admin result publication school isolation", () => {
  it("keeps an admin inside their own school when resolving and requesting schools", () => {
    const admin: SchoolActor = {
      id: TEACHER_USER_ID,
      role: "admin",
      schoolId: SCHOOL_A,
    };

    expect(canAccessSchool(admin, SCHOOL_A)).toBe(true);
    expect(canAccessSchool(admin, SCHOOL_B)).toBe(false);
    expect(resolveScopedSchoolId(admin)).toBe(SCHOOL_A);
    expect(
      resolveScopedSchoolId(admin, {
        requestedSchoolId: SCHOOL_A,
        activeSchoolId: SCHOOL_B,
      }),
    ).toBe(SCHOOL_A);
    expect(() =>
      resolveScopedSchoolId(admin, { requestedSchoolId: SCHOOL_B }),
    ).toThrowError(
      expect.objectContaining({
        code: SCHOOL_ACCESS_ERROR_CODES.CROSS_SCHOOL_ACCESS,
      }),
    );
  });
});
