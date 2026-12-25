import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  db: {},
}));

import {
  getTeacherAssignments,
  getTeacherById,
} from "@/lib/teachers/queries";

describe("teacher queries", () => {
  it("returns null for an invalid teacher id without querying", async () => {
    await expect(getTeacherById("not-a-uuid")).resolves.toBeNull();
  });

  it("returns empty assignment lists for an invalid teacher id", async () => {
    await expect(getTeacherAssignments("not-a-uuid")).resolves.toEqual({
      classAssignments: [],
      subjectAssignments: [],
    });
  });
});
