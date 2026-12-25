import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  academicSessionSchema,
  classSchema,
  sectionSchema,
  subjectSchema,
} from "@/lib/academic/validation";
import {
  actionError,
  actionSuccess,
  formErrorState,
  getFieldErrors,
  getFormBoolean,
  getFormString,
  getOptionalFormString,
  isUniqueViolation,
  validationErrorState,
} from "@/lib/academic/action-utils";
import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";

const requireAcademicManager = vi.hoisted(() => vi.fn());

vi.mock("@/lib/academic/access", () => ({
  requireAcademicManager,
  GUEST_READ_ONLY_MESSAGE: "Guest preview mode is read-only.",
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {},
}));

import {
  activateAcademicSessionAction,
  createAcademicSessionAction,
} from "@/lib/academic/actions";

describe("academic session validation", () => {
  it("accepts a valid academic session", () => {
    const result = academicSessionSchema.safeParse({
      name: "2026-2027",
      startDate: "2026-09-01",
      endDate: "2027-06-30",
    });

    expect(result.success).toBe(true);
  });

  it("rejects an invalid date range", () => {
    const result = academicSessionSchema.safeParse({
      name: "2026-2027",
      startDate: "2026-09-01",
      endDate: "2026-06-30",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(getFieldErrors(result.error)).toMatchObject({
        endDate: "End date must be after the start date.",
      });
    }
  });

  it("rejects impossible calendar dates and short names", () => {
    const result = academicSessionSchema.safeParse({
      name: "A",
      startDate: "2026-02-31",
      endDate: "2026-03-01",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = getFieldErrors(result.error);
      expect(errors.startDate).toBeTruthy();
      expect(errors.name).toBeTruthy();
    }
  });
});

describe("class, section, and subject validation", () => {
  it("validates classes with a session and status", () => {
    expect(
      classSchema.safeParse({
        name: "Grade 6",
        academicSessionId: "11111111-1111-4111-8111-111111111111",
        isActive: true,
      }).success,
    ).toBe(true);
    expect(
      classSchema.safeParse({
        name: "",
        academicSessionId: "not-a-uuid",
        isActive: false,
      }).success,
    ).toBe(false);
  });

  it("validates section capacity and class link", () => {
    expect(
      sectionSchema.safeParse({
        classId: "11111111-1111-4111-8111-111111111111",
        name: "A",
        capacity: 40,
      }).success,
    ).toBe(true);
    expect(
      sectionSchema.safeParse({
        classId: "11111111-1111-4111-8111-111111111111",
        name: "A",
        capacity: null,
      }).success,
    ).toBe(true);
    expect(
      sectionSchema.safeParse({
        classId: "bad",
        name: "",
        capacity: 0,
      }).success,
    ).toBe(false);
  });

  it("validates subject codes, descriptions, and status", () => {
    expect(
      subjectSchema.safeParse({
        name: "Mathematics",
        code: "MATH-101",
        description: null,
        isActive: true,
      }).success,
    ).toBe(true);
    const invalid = subjectSchema.safeParse({
      name: "M",
      code: "math 101",
      description: "x".repeat(501),
      isActive: true,
    });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const errors = getFieldErrors(invalid.error);
      expect(errors.name).toBeTruthy();
      expect(errors.code).toBeTruthy();
      expect(errors.description).toBeTruthy();
    }
  });
});

describe("academic action helpers", () => {
  it("reads and trims form values", () => {
    const formData = new FormData();
    formData.set("name", " 2026-2027 ");
    formData.set("empty", "   ");
    formData.set("active", "on");

    expect(getFormString(formData, "name")).toBe(" 2026-2027 ");
    expect(getOptionalFormString(formData, "empty")).toBeNull();
    expect(getOptionalFormString(formData, "name")).toBe("2026-2027");
    expect(getFormBoolean(formData, "active")).toBe(true);
    expect(getFormBoolean(formData, "missing")).toBe(false);
  });

  it("builds validation and result states", () => {
    const parsed = academicSessionSchema.safeParse({
      name: "",
      startDate: "bad",
      endDate: "bad",
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const state = validationErrorState(parsed.error);
      expect(state.status).toBe("error");
      expect(state.fieldErrors?.name).toBeTruthy();
    }

    expect(INITIAL_ACADEMIC_FORM_STATE.status).toBe("idle");
    expect(formErrorState("Nope", { name: "Bad name" })).toEqual({
      status: "error",
      message: "Nope",
      fieldErrors: { name: "Bad name" },
    });
    expect(actionSuccess("Saved")).toEqual({
      status: "success",
      message: "Saved",
    });
    expect(actionError("Failed")).toEqual({
      status: "error",
      message: "Failed",
    });
  });

  it("detects nested PostgreSQL unique violations", () => {
    expect(isUniqueViolation({ code: "23505" })).toBe(true);
    expect(
      isUniqueViolation({ cause: { cause: { code: "23505" } } }),
    ).toBe(true);
    expect(isUniqueViolation({ code: "23503" })).toBe(false);
    expect(isUniqueViolation(new Error("duplicate"))).toBe(false);
  });
});

describe("academic session actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks guests from changing academic sessions", async () => {
    requireAcademicManager.mockResolvedValueOnce(null);

    const state = await createAcademicSessionAction(
      INITIAL_ACADEMIC_FORM_STATE,
      new FormData(),
    );
    const result = await activateAcademicSessionAction("not-a-uuid");

    expect(state).toEqual({
      status: "error",
      message: "Guest preview mode is read-only.",
    });
    expect(result).toEqual({
      status: "error",
      message: "Guest preview mode is read-only.",
    });
  });

  it("returns field errors before touching the database", async () => {
    requireAcademicManager.mockResolvedValueOnce({ id: "admin-1" });

    const formData = new FormData();
    formData.set("name", "2026-2027");
    formData.set("startDate", "2027-09-01");
    formData.set("endDate", "2027-06-30");

    const state = await createAcademicSessionAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData,
    );

    expect(state.status).toBe("error");
    expect(state.fieldErrors?.endDate).toBeTruthy();
  });
});
