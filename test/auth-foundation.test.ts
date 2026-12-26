import { describe, expect, it } from "vitest";

import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  getPlatformSchoolId,
  isPlatformSchoolId,
  normalizeSchoolId,
  normalizeUsername,
} from "@/lib/auth/school-id";
import {
  changePasswordSchema,
  signInSchema,
} from "@/lib/auth/validation";

describe("auth password helpers", () => {
  it("hashes and verifies a password", async () => {
    const password = "Secret123!";
    const hash = await hashPassword(password);

    expect(hash).not.toBe(password);
    await expect(verifyPassword(password, hash)).resolves.toBe(true);
    await expect(verifyPassword("Wrong123!", hash)).resolves.toBe(false);
  });

  it("normalizes school IDs and usernames", () => {
    expect(normalizeSchoolId("  edusync23 ")).toBe("EDUSYNC23");
    expect(normalizeUsername("  Admin@Example.COM ")).toBe(
      "admin@example.com",
    );
    expect(getPlatformSchoolId()).toBe("PLATFORM");
    expect(getPlatformSchoolId(" preview ")).toBe("PREVIEW");
    expect(isPlatformSchoolId(" platform ")).toBe(true);
    expect(isPlatformSchoolId("platform", "preview")).toBe(false);
    expect(isPlatformSchoolId("preview", "preview")).toBe(true);
  });

  it("normalizes and validates sign-in credentials", () => {
    const result = signInSchema.safeParse({
      schoolId: "  edusync23 ",
      username: "  Admin@Example.COM ",
      password: "Secret123!",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.schoolId).toBe("EDUSYNC23");
      expect(result.data.username).toBe("admin@example.com");
    }

    expect(
      signInSchema.safeParse({
        schoolId: "",
        username: "",
        password: "",
      }).success,
    ).toBe(false);
  });

  it("validates password change input", () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPass1",
        newPassword: "NewPass123",
        confirmPassword: "NewPass123",
      }).success,
    ).toBe(true);

    const mismatch = changePasswordSchema.safeParse({
      currentPassword: "OldPass1",
      newPassword: "NewPass123",
      confirmPassword: "Different123",
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.flatten().fieldErrors.confirmPassword).toContain(
        "Passwords do not match.",
      );
    }

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "SamePass1",
        newPassword: "SamePass1",
        confirmPassword: "SamePass1",
      }).success,
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPass1",
        newPassword: "weak",
        confirmPassword: "weak",
      }).success,
    ).toBe(false);
  });
});
