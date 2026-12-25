import { beforeEach, describe, expect, it, vi } from "vitest";

const requireStudentManager = vi.hoisted(() => vi.fn());

vi.mock("@/lib/students/access", () => ({
  requireStudentManager,
  STUDENT_GUEST_READ_ONLY_MESSAGE:
    "Guest preview mode is read-only. Student records cannot be changed.",
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {},
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import {
  createStudentAction,
  updateStudentAction,
  updateStudentStatusAction,
} from "@/lib/students/actions";

function createStudentForm(overrides: Record<string, string> = {}) {
  const formData = new FormData();
  const values: Record<string, string> = {
    fullName: "Amina Khan",
    email: "amina@example.com",
    password: "Student123",
    confirmPassword: "Student123",
    admissionNumber: "",
    classId: "",
    sectionId: "",
    dateOfBirth: "2015-04-12",
    admissionDate: "2026-09-01",
    phone: "",
    address: "",
    ...overrides,
  };

  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value);
  }

  return formData;
}

describe("student actions authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks guests from creating, editing, and changing student status", async () => {
    requireStudentManager.mockResolvedValue(null);

    const created = await createStudentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      createStudentForm(),
    );
    const updated = await updateStudentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      createStudentForm({
        id: "11111111-1111-4111-8111-111111111111",
      }),
    );
    const status = await updateStudentStatusAction(
      "11111111-1111-4111-8111-111111111111",
      "graduated",
    );

    const expected = {
      status: "error",
      message:
        "Guest preview mode is read-only. Student records cannot be changed.",
    };

    expect(created).toEqual(expected);
    expect(updated).toEqual(expected);
    expect(status).toEqual(expected);
  });
});

describe("student action validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireStudentManager.mockResolvedValue({ id: "admin-1" });
  });

  it("returns validation errors before touching the database", async () => {
    const state = await createStudentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      createStudentForm({
        email: "not-an-email",
        password: "Student123",
        confirmPassword: "Different123",
        dateOfBirth: "2026-09-05",
      }),
    );

    expect(state.status).toBe("error");
    expect(state.fieldErrors?.email).toBeTruthy();
    expect(state.fieldErrors?.confirmPassword).toBe("Passwords do not match.");
    expect(state.fieldErrors?.dateOfBirth).toBe(
      "Date of birth must be before the admission date.",
    );
  });

  it("requires a valid student id and admission number when editing", async () => {
    const badId = await updateStudentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      createStudentForm({ id: "not-a-uuid" }),
    );
    expect(badId).toEqual({
      status: "error",
      message: "The selected student is invalid.",
    });

    const missingAdmission = await updateStudentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      createStudentForm({
        id: "11111111-1111-4111-8111-111111111111",
        admissionNumber: "",
      }),
    );
    expect(missingAdmission.status).toBe("error");
    expect(missingAdmission.fieldErrors?.admissionNumber).toBe(
      "Admission number is required.",
    );
  });

  it("rejects invalid status updates before touching the database", async () => {
    expect(
      await updateStudentStatusAction("not-a-uuid", "graduated"),
    ).toEqual({
      status: "error",
      message: "Invalid student status update.",
    });

    expect(
      await updateStudentStatusAction(
        "11111111-1111-4111-8111-111111111111",
        "deleted",
      ),
    ).toEqual({
      status: "error",
      message: "Invalid student status update.",
    });
  });
});
