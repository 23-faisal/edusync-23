import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  db: {},
}));

import {
  getStudentAcademicSummary,
  getStudentById,
} from "@/lib/students/queries";

const SCHOOL_ID = "00000000-0000-4000-8000-000000000001";

describe("student queries", () => {
  it("returns null for an invalid student id without querying", async () => {
    await expect(getStudentById(SCHOOL_ID, "not-a-uuid")).resolves.toBeNull();
  });

  it("returns an empty academic summary for unassigned students", async () => {
    await expect(
      getStudentAcademicSummary(SCHOOL_ID, null, null),
    ).resolves.toEqual({
      classTeacher: null,
      subjects: [],
      lessonCount: 0,
    });
  });
});
