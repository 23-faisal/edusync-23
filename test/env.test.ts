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
