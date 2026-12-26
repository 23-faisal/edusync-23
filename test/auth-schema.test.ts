import { getTableColumns } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  accounts,
  sessions,
  userRoleEnum,
  users,
  verificationTokens,
} from "@/lib/db/schema";

describe("auth schema", () => {
  it("defines the roles required by the platform", () => {
    expect(userRoleEnum.enumValues).toEqual([
      "super_admin",
      "admin",
      "accounts",
      "class_teacher",
      "teacher",
      "student",
      "parent",
    ]);
  });

  it("enforces single-school membership for non-super-admin users", () => {
    const config = getTableConfig(users);
    expect(config.checks.map((check) => check.name)).toContain(
      "users_school_membership_check",
    );
  });

  it("includes the columns required by the Auth.js adapter", () => {
    expect(Object.keys(getTableColumns(users))).toEqual(
      expect.arrayContaining([
        "id",
        "schoolId",
        "username",
        "name",
        "email",
        "emailVerified",
        "image",
        "passwordHash",
        "role",
      ]),
    );

    expect(Object.keys(getTableColumns(accounts))).toEqual(
      expect.arrayContaining([
        "userId",
        "type",
        "provider",
        "providerAccountId",
        "refresh_token",
        "access_token",
        "expires_at",
        "token_type",
        "scope",
        "id_token",
        "session_state",
      ]),
    );

    expect(Object.keys(getTableColumns(sessions))).toEqual(
      expect.arrayContaining(["sessionToken", "userId", "expires"]),
    );

    expect(Object.keys(getTableColumns(verificationTokens))).toEqual(
      expect.arrayContaining(["identifier", "token", "expires"]),
    );
  });
});
