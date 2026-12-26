import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  db: {},
}));

import {
  getManagedSchoolById,
  getSchoolAuditLogs,
} from "@/lib/schools/management-queries";

describe("school management queries", () => {
  it("returns null for an invalid school id without querying", async () => {
    await expect(getManagedSchoolById("not-a-uuid")).resolves.toBeNull();
  });

  it("returns an empty audit history for an invalid school id", async () => {
    await expect(getSchoolAuditLogs("not-a-uuid")).resolves.toEqual([]);
  });
});
