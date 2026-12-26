import { describe, expect, it } from "vitest";

import { parseEnv } from "@/lib/env";

const validEnv = {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/edusync23_test",
  AUTH_SECRET: "0123456789abcdef0123456789abcdef",
};

describe("parseEnv", () => {
  it("parses a valid environment", () => {
    const env = parseEnv(validEnv);

    expect(env.DATABASE_URL).toBe(validEnv.DATABASE_URL);
    expect(env.NODE_ENV).toBe("test");
    expect(env.SUPER_ADMIN_SCHOOL_ID).toBe("PLATFORM");
    expect(env.SUPER_ADMIN_EMAIL).toBeUndefined();
    expect(env.SUPER_ADMIN_PASSWORD).toBeUndefined();
    expect(env.GUEST_PREVIEW_SCHOOL_CODE).toBe("EDUSYNC23");
  });

  it("normalizes the designated guest preview school code", () => {
    const env = parseEnv({
      ...validEnv,
      GUEST_PREVIEW_SCHOOL_CODE: " demo-school ",
    });

    expect(env.GUEST_PREVIEW_SCHOOL_CODE).toBe("DEMO-SCHOOL");
  });

  it("rejects a guest preview school code that matches the platform School ID", () => {
    expect(() =>
      parseEnv({
        ...validEnv,
        SUPER_ADMIN_SCHOOL_ID: "PLATFORM",
        GUEST_PREVIEW_SCHOOL_CODE: "platform",
      }),
    ).toThrow(/GUEST_PREVIEW_SCHOOL_CODE/);
  });

  it("normalizes optional super admin bootstrap variables", () => {
    const env = parseEnv({
      ...validEnv,
      SUPER_ADMIN_SCHOOL_ID: " preview ",
      SUPER_ADMIN_EMAIL: " SuperAdmin@Example.COM ",
      SUPER_ADMIN_PASSWORD: "SuperSecret123",
    });

    expect(env.SUPER_ADMIN_SCHOOL_ID).toBe("PREVIEW");
    expect(env.SUPER_ADMIN_EMAIL).toBe("superadmin@example.com");
    expect(env.SUPER_ADMIN_PASSWORD).toBe("SuperSecret123");
  });

  it("treats blank optional super admin variables as unset", () => {
    const env = parseEnv({
      ...validEnv,
      SUPER_ADMIN_SCHOOL_ID: "",
      SUPER_ADMIN_EMAIL: " ",
      SUPER_ADMIN_PASSWORD: "",
    });

    expect(env.SUPER_ADMIN_SCHOOL_ID).toBe("PLATFORM");
    expect(env.SUPER_ADMIN_EMAIL).toBeUndefined();
    expect(env.SUPER_ADMIN_PASSWORD).toBeUndefined();
  });

  it("requires super admin email and password together and validates formats", () => {
    expect(() =>
      parseEnv({
        ...validEnv,
        SUPER_ADMIN_EMAIL: "superadmin@example.com",
      }),
    ).toThrow(/SUPER_ADMIN_EMAIL.*SUPER_ADMIN_PASSWORD/);

    expect(() =>
      parseEnv({
        ...validEnv,
        SUPER_ADMIN_EMAIL: "not-an-email",
        SUPER_ADMIN_PASSWORD: "SuperSecret123",
      }),
    ).toThrow(/SUPER_ADMIN_EMAIL/);

    expect(() =>
      parseEnv({
        ...validEnv,
        SUPER_ADMIN_EMAIL: "superadmin@example.com",
        SUPER_ADMIN_PASSWORD: "short",
      }),
    ).toThrow(/SUPER_ADMIN_PASSWORD/);
  });

  it("rejects a platform School ID that collides with the default school code", () => {
    expect(() =>
      parseEnv({
        ...validEnv,
        SUPER_ADMIN_SCHOOL_ID: "edusync23",
      }),
    ).toThrow(/SUPER_ADMIN_SCHOOL_ID/);
  });

  it("rejects invalid database URLs and short auth secrets", () => {
    expect(() =>
      parseEnv({
        ...validEnv,
        DATABASE_URL: "mysql://localhost:3306/edusync",
        AUTH_SECRET: "too-short",
      }),
    ).toThrow(/DATABASE_URL.*AUTH_SECRET/);
  });
});
