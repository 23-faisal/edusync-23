import { describe, expect, it } from "vitest";

import {
  changeAdminPasswordSchema,
  changeSchoolUserPasswordSchema,
  createAccountsUserSchema,
  createSchoolSchema,
  createSchoolUserSchema,
  removeAccountsUserSchema,
  schoolCodeSchema,
  schoolStatusActionSchema,
  updateSchoolSchema,
} from "@/lib/schools/validation";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";

const validSchool = {
  code: "greenwood",
  name: "Greenwood High School",
  contactEmail: "office@greenwood.example",
  contactPhone: "+92 300 1234567",
  address: "12 Main Road",
  website: "https://greenwood.example",
};

const validSchoolUser = {
  schoolId: SCHOOL_ID,
  fullName: "Sara Principal",
  username: "  Principal.One ",
  email: "  Principal@School.Example ",
  password: "SecurePass1",
  confirmPassword: "SecurePass1",
};

describe("school management validation", () => {
  it("normalizes School IDs and rejects invalid codes", () => {
    expect(schoolCodeSchema.parse("  greenwood ")).toBe("GREENWOOD");
    expect(schoolCodeSchema.parse("school-23_a")).toBe("SCHOOL-23_A");

    expect(schoolCodeSchema.safeParse("a").success).toBe(false);
    expect(schoolCodeSchema.safeParse("bad code").success).toBe(false);
    expect(schoolCodeSchema.safeParse("-BAD").success).toBe(false);
    expect(schoolCodeSchema.safeParse("A".repeat(33)).success).toBe(false);
  });

  it("accepts valid school details and empty optional fields", () => {
    const parsed = createSchoolSchema.parse(validSchool);

    expect(parsed.code).toBe("GREENWOOD");
    expect(parsed.contactEmail).toBe("office@greenwood.example");
    expect(parsed.address).toBe("12 Main Road");

    const minimal = createSchoolSchema.parse({
      code: "minimal",
      name: "Minimal School",
      contactEmail: null,
      contactPhone: null,
      address: null,
      website: null,
    });

    expect(minimal).toMatchObject({
      code: "MINIMAL",
      contactEmail: null,
      contactPhone: null,
      address: null,
      website: null,
    });
  });

  it("rejects invalid school contact details and websites", () => {
    const invalid = createSchoolSchema.safeParse({
      ...validSchool,
      code: "x",
      name: "A",
      contactEmail: "not-an-email",
      website: "ftp://greenwood.example",
    });

    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const paths = invalid.error.issues.map((issue) => issue.path[0]);
      expect(paths).toEqual(
        expect.arrayContaining([
          "code",
          "name",
          "contactEmail",
          "website",
        ]),
      );
    }

    expect(
      createSchoolSchema.safeParse({
        ...validSchool,
        website: "javascript:alert(1)",
      }).success,
    ).toBe(false);
  });

  it("requires a valid school UUID when updating a school", () => {
    expect(
      updateSchoolSchema.safeParse({ id: SCHOOL_ID, ...validSchool }).success,
    ).toBe(true);
    expect(
      updateSchoolSchema.safeParse({ id: "not-a-uuid", ...validSchool })
        .success,
    ).toBe(false);
  });

  it("only allows active or suspended school status transitions", () => {
    expect(
      schoolStatusActionSchema.safeParse({
        schoolId: SCHOOL_ID,
        status: "suspended",
      }).success,
    ).toBe(true);
    expect(
      schoolStatusActionSchema.safeParse({
        schoolId: SCHOOL_ID,
        status: "active",
      }).success,
    ).toBe(true);
    expect(
      schoolStatusActionSchema.safeParse({
        schoolId: SCHOOL_ID,
        status: "archived",
      }).success,
    ).toBe(false);
    expect(
      schoolStatusActionSchema.safeParse({
        schoolId: "bad",
        status: "suspended",
      }).success,
    ).toBe(false);
  });

  it("normalizes school staff usernames and emails", () => {
    const parsed = createSchoolUserSchema.parse(validSchoolUser);

    expect(parsed.username).toBe("principal.one");
    expect(parsed.email).toBe("principal@school.example");
    expect(parsed.schoolId).toBe(SCHOOL_ID);
  });

  it("rejects invalid staff usernames, emails, passwords, and mismatches", () => {
    const invalidUsername = createSchoolUserSchema.safeParse({
      ...validSchoolUser,
      username: "ab",
    });
    expect(invalidUsername.success).toBe(false);

    const invalidEmail = createSchoolUserSchema.safeParse({
      ...validSchoolUser,
      email: "not-an-email",
    });
    expect(invalidEmail.success).toBe(false);

    const weakPassword = createSchoolUserSchema.safeParse({
      ...validSchoolUser,
      password: "onlyletters",
      confirmPassword: "onlyletters",
    });
    expect(weakPassword.success).toBe(false);

    const mismatch = createSchoolUserSchema.safeParse({
      ...validSchoolUser,
      confirmPassword: "Different1",
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0]).toMatchObject({
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
  });

  it("validates administrator password changes", () => {
    expect(
      changeAdminPasswordSchema.safeParse({
        userId: SCHOOL_ID,
        password: "NewPassword1",
        confirmPassword: "NewPassword1",
      }).success,
    ).toBe(true);
    expect(
      changeAdminPasswordSchema.safeParse({
        userId: SCHOOL_ID,
        password: "NewPassword1",
        confirmPassword: "NewPassword2",
      }).success,
    ).toBe(false);
    expect(
      changeAdminPasswordSchema.safeParse({
        userId: "bad",
        password: "short",
        confirmPassword: "short",
      }).success,
    ).toBe(false);
  });
});

describe("school account provisioning validation", () => {
  it("validates and normalizes Admin-created Accounts users without accepting extra fields", () => {
    const parsed = createAccountsUserSchema.parse({
      fullName: " Accounts Officer ",
      username: "  Accounts.Two ",
      email: "  Accounts.Two@School.Example ",
      password: "SecurePass1",
      confirmPassword: "SecurePass1",
      role: "super_admin",
      schoolId: SCHOOL_ID,
    });

    expect(parsed).toMatchObject({
      fullName: "Accounts Officer",
      username: "accounts.two",
      email: "accounts.two@school.example",
    });
    expect(parsed).not.toHaveProperty("role");
    expect(parsed).not.toHaveProperty("schoolId");

    expect(
      createAccountsUserSchema.safeParse({
        fullName: "Accounts Officer",
        username: "accounts.two",
        email: "accounts.two@school.example",
        password: "SecurePass1",
        confirmPassword: "Different1",
      }).success,
    ).toBe(false);
  });

  it("validates school user password changes and account removals", () => {
    expect(
      changeSchoolUserPasswordSchema.safeParse({
        userId: SCHOOL_ID,
        password: "NewPassword1",
        confirmPassword: "NewPassword1",
      }).success,
    ).toBe(true);
    expect(
      changeSchoolUserPasswordSchema.safeParse({
        userId: SCHOOL_ID,
        password: "short",
        confirmPassword: "short",
      }).success,
    ).toBe(false);
    expect(
      changeSchoolUserPasswordSchema.safeParse({
        userId: SCHOOL_ID,
        password: "NewPassword1",
        confirmPassword: "NewPassword2",
      }).success,
    ).toBe(false);

    expect(removeAccountsUserSchema.safeParse({ userId: SCHOOL_ID }).success).toBe(
      true,
    );
    expect(removeAccountsUserSchema.safeParse({ userId: "bad" }).success).toBe(
      false,
    );
  });
});
