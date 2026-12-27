import { describe, expect, it } from "vitest";

import {
  createParentIdentity,
  generateParentLoginSuffix,
  getParentNameSlug,
  getSchoolLoginDomainSegment,
} from "@/lib/parents/identity";

describe("parent generated identity", () => {
  it("builds a normalized school-scoped username and email", () => {
    expect(createParentIdentity("Amina Khan", "EDUSYNC23", "AB12cd34")).toEqual(
      {
        username: "parent.amina.khan.ab12cd34",
        email:
          "parent.amina.khan.ab12cd34@edusync23.parents.edusync23.local",
      },
    );
  });

  it("normalizes accents, punctuation, and whitespace in names", () => {
    expect(getParentNameSlug("  José   O'Neil-Smith ")).toBe(
      "jose.o.neil.smith",
    );
    expect(getParentNameSlug("   ")).toBe("guardian");
    expect(getParentNameSlug("😀")).toBe("guardian");
  });

  it("sanitizes school codes and keeps generated logins within bounds", () => {
    expect(getSchoolLoginDomainSegment("Green Wood High!")).toBe(
      "green-wood-high",
    );
    expect(getSchoolLoginDomainSegment("---")).toBe("school");

    const longIdentity = createParentIdentity(
      "Abdul Rahman Muhammad Siddiqui Khan",
      "A-VERY-LONG-SCHOOL-CODE-NAME-THAT-EXCEEDS-THE-LIMIT",
      "a1b2c3d4",
    );

    expect(longIdentity.username.length).toBeLessThanOrEqual(64);
    expect(longIdentity.username).not.toContain("..");
    expect(longIdentity.email).toMatch(
      /^parent\.[a-z0-9.]+\.a1b2c3d4@[a-z0-9-]+\.parents\.edusync23\.local$/,
    );
  });

  it("generates random lowercase hex suffixes", () => {
    const first = generateParentLoginSuffix();

    expect(first).toMatch(/^[a-f0-9]{8}$/);
  });
});
