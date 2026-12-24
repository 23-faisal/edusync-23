import { describe, expect, it } from "vitest";

import {
  getRoleLabel,
  getUserInitials,
  isUserRole,
  USER_ROLES,
} from "@/lib/auth/roles";

describe("auth role helpers", () => {
  it("recognizes only supported roles", () => {
    expect(USER_ROLES).toEqual(["admin", "teacher", "student", "parent"]);

    for (const role of USER_ROLES) {
      expect(isUserRole(role)).toBe(true);
    }

    expect(isUserRole("superadmin")).toBe(false);
    expect(isUserRole(null)).toBe(false);
    expect(isUserRole(42)).toBe(false);
  });

  it("formats role labels", () => {
    expect(getRoleLabel("admin")).toBe("Administrator");
    expect(getRoleLabel("teacher")).toBe("Teacher");
    expect(getRoleLabel("student")).toBe("Student");
    expect(getRoleLabel("parent")).toBe("Parent");
  });

  it("derives user initials safely", () => {
    expect(getUserInitials("Ada Lovelace")).toBe("AL");
    expect(getUserInitials("Mary Jane Watson")).toBe("MJ");
    expect(getUserInitials("Prince")).toBe("P");
    expect(getUserInitials("   ")).toBe("?");
  });
});
