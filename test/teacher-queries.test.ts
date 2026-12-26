import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  db: {},
}));

import {
  getTeacherAssignments,
  getTeacherById,
} from "@/lib/teachers/queries";

const SCHOOL_ID = "00000000-0000-4000-8000-000000000001";

describe("teacher queries", () => {
  it("returns null for an invalid teacher id without querying", async () => {
    await expect(getTeacherById(SCHOOL_ID, "not-a-uuid")).resolves.toBeNull();
  });

  it("returns empty assignment lists for an invalid teacher id", async () => {
    await expect(
      getTeacherAssignments(SCHOOL_ID, "not-a-uuid"),
    ).resolves.toEqual({
      classAssignments: [],
      subjectAssignments: [],
    });
  });
});
