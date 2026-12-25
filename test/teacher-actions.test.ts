import { beforeEach, describe, expect, it, vi } from "vitest";

const requireTeacherManager = vi.hoisted(() => vi.fn());

vi.mock("@/lib/teachers/access", () => ({
  requireTeacherManager,
  TEACHER_GUEST_READ_ONLY_MESSAGE:
    "Guest preview mode is read-only. Teacher records cannot be changed.",
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {},
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import {
  createTeacherAction,
  updateTeacherAction,
  updateTeacherStatusAction,
} from "@/lib/teachers/actions";

function createTeacherForm(overrides: Record<string, string> = {}) {
  const formData = new FormData();
  const values: Record<string, string> = {
    fullName: "Sara Ahmed",
    email: "sara@example.com",
    password: "Teacher123",
    confirmPassword: "Teacher123",
    employeeId: "",
    phone: "",
    address: "",
    qualification: "",
    joiningDate: "2026-08-15",
    ...overrides,
  };

  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value);
  }

  return formData;
}

describe("teacher actions authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks guests from creating, editing, and changing teacher status", async () => {
    requireTeacherManager.mockResolvedValue(null);

    const created = await createTeacherAction(
      INITIAL_ACADEMIC_FORM_STATE,
      createTeacherForm(),
    );
    const updated = await updateTeacherAction(
      INITIAL_ACADEMIC_FORM_STATE,
      createTeacherForm({
        id: "11111111-1111-4111-8111-111111111111",
      }),
    );
    const status = await updateTeacherStatusAction(
      "11111111-1111-4111-8111-111111111111",
      "on_leave",
    );

    const expected = {
      status: "error",
      message:
        "Guest preview mode is read-only. Teacher records cannot be changed.",
    };

    expect(created).toEqual(expected);
    expect(updated).toEqual(expected);
    expect(status).toEqual(expected);
  });
});

describe("teacher action validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireTeacherManager.mockResolvedValue({ id: "admin-1" });
  });

  it("returns validation errors before touching the database", async () => {
    const state = await createTeacherAction(
      INITIAL_ACADEMIC_FORM_STATE,
      createTeacherForm({
        email: "not-an-email",
        employeeId: "bad employee id",
        password: "Teacher123",
        confirmPassword: "Different123",
        joiningDate: "2026-02-31",
      }),
    );

    expect(state.status).toBe("error");
    expect(state.fieldErrors?.email).toBeTruthy();
    expect(state.fieldErrors?.employeeId).toBeTruthy();
    expect(state.fieldErrors?.joiningDate).toBeTruthy();
    expect(state.fieldErrors?.confirmPassword).toBe("Passwords do not match.");
  });

  it("requires a valid teacher id and employee ID when editing", async () => {
    const badId = await updateTeacherAction(
      INITIAL_ACADEMIC_FORM_STATE,
      createTeacherForm({ id: "not-a-uuid" }),
    );
    expect(badId).toEqual({
      status: "error",
      message: "The selected teacher is invalid.",
    });

    const missingEmployee = await updateTeacherAction(
      INITIAL_ACADEMIC_FORM_STATE,
      createTeacherForm({
        id: "11111111-1111-4111-8111-111111111111",
        employeeId: "",
      }),
    );
    expect(missingEmployee.status).toBe("error");
    expect(missingEmployee.fieldErrors?.employeeId).toBe(
      "Employee ID is required.",
    );
  });

  it("rejects invalid status updates before touching the database", async () => {
    expect(
      await updateTeacherStatusAction("not-a-uuid", "on_leave"),
    ).toEqual({
      status: "error",
      message: "Invalid teacher status update.",
    });

    expect(
      await updateTeacherStatusAction(
        "11111111-1111-4111-8111-111111111111",
        "graduated",
      ),
    ).toEqual({
      status: "error",
      message: "Invalid teacher status update.",
    });
  });
});
