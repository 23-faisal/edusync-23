import { describe, expect, it } from "vitest";

import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { signInSchema } from "@/lib/auth/validation";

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
});
