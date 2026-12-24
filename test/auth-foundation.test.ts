import { describe, expect, it } from "vitest";

import { hashPassword, verifyPassword } from "@/lib/auth/password";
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

  it("normalizes and validates sign-in credentials", () => {
    const result = signInSchema.safeParse({
      email: "  Admin@Example.COM ",
      password: "Secret123!",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("admin@example.com");
    }

    expect(
      signInSchema.safeParse({ email: "not-an-email", password: "x" }).success,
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
