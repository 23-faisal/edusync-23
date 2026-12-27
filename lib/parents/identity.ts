import { randomBytes } from "node:crypto";

/**
 * Placeholder parent login format.
 *
 * The exact production format is still open; keep generation centralized here
 * so the format can be finalized later without touching the parent actions or
 * UI. Current shape:
 *   username: parent.<parent-name-slug>.<random-hex>
 *   email:    <username>@<school-code-slug>.parents.edusync23.local
 */
const PARENT_USERNAME_PREFIX = "parent";
const PARENT_EMAIL_ROOT_DOMAIN = "parents.edusync23.local";
const MAX_PARENT_NAME_SLUG_LENGTH = 32;
const MAX_SCHOOL_CODE_SLUG_LENGTH = 24;
const PARENT_LOGIN_SUFFIX_LENGTH = 8;

function slugify(value: string, separator: "." | "-"): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, separator)
    .split(separator)
    .filter(Boolean)
    .join(separator);
}

export function getParentNameSlug(fullName: string): string {
  const slug = slugify(fullName, ".")
    .slice(0, MAX_PARENT_NAME_SLUG_LENGTH)
    .replace(/\.+$/g, "");

  return slug || "guardian";
}

export function getSchoolLoginDomainSegment(schoolCode: string): string {
  const slug = slugify(schoolCode, "-")
    .slice(0, MAX_SCHOOL_CODE_SLUG_LENGTH)
    .replace(/-+$/g, "");

  return slug || "school";
}

export function generateParentLoginSuffix(): string {
  return randomBytes(4)
    .toString("hex")
    .slice(0, PARENT_LOGIN_SUFFIX_LENGTH);
}

export type ParentIdentity = {
  username: string;
  email: string;
};

export function createParentIdentity(
  parentName: string,
  schoolCode: string,
  suffix: string = generateParentLoginSuffix(),
): ParentIdentity {
  const nameSlug = getParentNameSlug(parentName);
  const normalizedSuffix =
    suffix
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, PARENT_LOGIN_SUFFIX_LENGTH) || "0";
  const username = `${PARENT_USERNAME_PREFIX}.${nameSlug}.${normalizedSuffix}`;
  const schoolSegment = getSchoolLoginDomainSegment(schoolCode);
  const email = `${username}@${schoolSegment}.${PARENT_EMAIL_ROOT_DOMAIN}`;

  return { username, email };
}
