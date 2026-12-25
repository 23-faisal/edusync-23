import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  db: {},
}));

import {
  getStudentAcademicSummary,
  getStudentById,
} from "@/lib/students/queries";

describe("student queries", () => {
  it("returns null for an invalid student id without querying", async () => {
    await expect(getStudentById("not-a-uuid")).resolves.toBeNull();
  });

  it("returns an empty academic summary for unassigned students", async () => {
    await expect(getStudentAcademicSummary(null, null)).resolves.toEqual({
      classTeacher: null,
      subjects: [],
      lessonCount: 0,
    });
  });
});
