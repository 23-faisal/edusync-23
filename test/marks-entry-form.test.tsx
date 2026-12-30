import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const saveMarksAction = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());

vi.mock("@/lib/marks/actions", () => ({
  saveMarksAction,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

import { MarksEntryForm } from "@/components/marks/MarksEntryForm";
import type { MarksRosterStudent } from "@/lib/marks/types";

const SCHEDULE_ID = "11111111-1111-4111-8111-111111111111";
const SECTION_ID = "22222222-2222-4222-8222-222222222222";
const STUDENT_ONE_ID = "33333333-3333-4333-8333-333333333333";
const STUDENT_TWO_ID = "44444444-4444-4444-8444-444444444444";
const STUDENT_THREE_ID = "55555555-5555-4555-8555-555555555555";

const students: MarksRosterStudent[] = [
  {
    id: STUDENT_ONE_ID,
    userId: "66666666-6666-4666-8666-666666666666",
    name: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    mark: {
      id: "77777777-7777-4777-8777-777777777777",
      marksObtained: 82.5,
      isAbsent: false,
      remarks: "Strong work",
      enteredById: "88888888-8888-4888-8888-888888888888",
      updatedAt: "2026-10-08T09:30:00.000Z",
    },
  },
  {
    id: STUDENT_TWO_ID,
    userId: "99999999-9999-4999-8999-999999999999",
    name: "Omar Khan",
    admissionNumber: "ADM-2026-0002",
    mark: {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      marksObtained: 0,
      isAbsent: true,
      remarks: "Sick leave",
      enteredById: "88888888-8888-4888-8888-888888888888",
      updatedAt: "2026-10-08T09:30:00.000Z",
    },
  },
  {
    id: STUDENT_THREE_ID,
    userId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    name: "Ayesha Ali",
    admissionNumber: "ADM-2026-0003",
    mark: null,
  },
];

type SerializedEntry = {
  studentId: string;
  isAbsent: boolean;
  marksObtained: number | null;
  remarks: string | null;
};

function getEntries(container: HTMLElement) {
  const input = container.querySelector<HTMLInputElement>(
    'input[name="entries"]',
  );

  expect(input).not.toBeNull();
  return JSON.parse(input?.value ?? "[]") as SerializedEntry[];
}

describe("MarksEntryForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders existing marks and serializes edits, absences, and remarks", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MarksEntryForm
        examScheduleId={SCHEDULE_ID}
        sectionId={SECTION_ID}
        maxMarks={100}
        students={students}
        canEdit
      />,
    );

    expect(
      screen.getByRole("spinbutton", { name: "Marks for Sara Khan" }),
    ).toHaveValue(82.5);
    expect(
      screen.getByRole("spinbutton", { name: "Marks for Omar Khan" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("checkbox", { name: "Mark Omar Khan absent" }),
    ).toBeChecked();
    expect(
      screen.getByRole("textbox", { name: "Remarks for Sara Khan" }),
    ).toHaveValue("Strong work");
    expect(
      screen.getByRole("textbox", { name: "Remarks for Omar Khan" }),
    ).toHaveValue("Sick leave");
    expect(screen.getAllByText("Out of 100")).toHaveLength(3);
    expect(
      screen.getByRole("button", { name: "Save marks" }),
    ).toBeInTheDocument();

    expect(getEntries(container)).toEqual([
      {
        studentId: STUDENT_ONE_ID,
        isAbsent: false,
        marksObtained: 82.5,
        remarks: "Strong work",
      },
      {
        studentId: STUDENT_TWO_ID,
        isAbsent: true,
        marksObtained: null,
        remarks: "Sick leave",
      },
      {
        studentId: STUDENT_THREE_ID,
        isAbsent: false,
        marksObtained: null,
        remarks: null,
      },
    ]);

    await user.clear(
      screen.getByRole("spinbutton", { name: "Marks for Sara Khan" }),
    );
    await user.type(
      screen.getByRole("spinbutton", { name: "Marks for Sara Khan" }),
      "91",
    );
    await user.clear(
      screen.getByRole("textbox", { name: "Remarks for Sara Khan" }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Remarks for Sara Khan" }),
      "  Excellent  ",
    );
    await user.type(
      screen.getByRole("spinbutton", { name: "Marks for Ayesha Ali" }),
      "77",
    );

    expect(getEntries(container)).toEqual([
      {
        studentId: STUDENT_ONE_ID,
        isAbsent: false,
        marksObtained: 91,
        remarks: "Excellent",
      },
      {
        studentId: STUDENT_TWO_ID,
        isAbsent: true,
        marksObtained: null,
        remarks: "Sick leave",
      },
      {
        studentId: STUDENT_THREE_ID,
        isAbsent: false,
        marksObtained: 77,
        remarks: null,
      },
    ]);

    await user.click(
      screen.getByRole("checkbox", { name: "Mark Ayesha Ali absent" }),
    );

    expect(
      screen.getByRole("spinbutton", { name: "Marks for Ayesha Ali" }),
    ).toBeDisabled();
    expect(getEntries(container)[2]).toEqual({
      studentId: STUDENT_THREE_ID,
      isAbsent: true,
      marksObtained: null,
      remarks: null,
    });
  });

  it("renders read-only marks without editable controls", () => {
    render(
      <MarksEntryForm
        examScheduleId={SCHEDULE_ID}
        sectionId={SECTION_ID}
        maxMarks={100}
        students={students}
        canEdit={false}
      />,
    );

    expect(screen.getByText("82.5 / 100")).toBeInTheDocument();
    expect(screen.getByText("Strong work")).toBeInTheDocument();
    expect(screen.getByText("Not entered")).toBeInTheDocument();
    expect(screen.getAllByText("Absent").length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("spinbutton", { name: "Marks for Sara Khan" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: "Remarks for Sara Khan" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: "Mark Ayesha Ali absent" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Save marks" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Previously saved/)).not.toBeInTheDocument();
  });
});
