import { describe, expect, it } from "vitest";

import {
  getDashboardPathForRole,
  getSafeCallbackPath,
} from "@/lib/auth/redirect";

describe("auth redirect helpers", () => {
  it("accepts safe relative callback paths", () => {
    expect(getSafeCallbackPath("/lists/students?page=2")).toBe(
      "/lists/students?page=2",
    );
    expect(getSafeCallbackPath("/admin")).toBe("/admin");
  });

  it("rejects external, protocol-relative, and auth paths", () => {
    expect(getSafeCallbackPath("https://evil.example")).toBe("/");
    expect(getSafeCallbackPath("//evil.example")).toBe("/");
    expect(getSafeCallbackPath("/\\evil.example")).toBe("/");
    expect(getSafeCallbackPath("/sign-in")).toBe("/");
    expect(getSafeCallbackPath("/api/auth/session")).toBe("/");
    expect(getSafeCallbackPath(undefined)).toBe("/");
  });

  it("maps each role to its dashboard", () => {
    expect(getDashboardPathForRole("super_admin")).toBe("/super-admin");
    expect(getDashboardPathForRole("admin")).toBe("/admin");
    expect(getDashboardPathForRole("accounts")).toBe("/accounts");
    expect(getDashboardPathForRole("class_teacher")).toBe("/teacher");
    expect(getDashboardPathForRole("teacher")).toBe("/teacher");
    expect(getDashboardPathForRole("student")).toBe("/student");
    expect(getDashboardPathForRole("parent")).toBe("/parent");
  });
});
