import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const markStudentAttendanceAction = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());

vi.mock("@/lib/attendance/actions", () => ({
  markStudentAttendanceAction,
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

import {
  AttendanceRosterForm,
  type AttendanceRosterRow,
} from "@/components/attendance/AttendanceRosterForm";

const CLASS_ID = "11111111-1111-4111-8111-111111111111";
const SECTION_ID = "22222222-2222-4222-8222-222222222222";
const DATE = "2026-09-14";

const students: AttendanceRosterRow[] = [
  {
    id: "33333333-3333-4333-8333-333333333333",
    name: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    attendance: null,
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    name: "Omar Khan",
    admissionNumber: "ADM-2026-0002",
    attendance: {
      status: "present",
      remarks: "On time",
    },
  },
];

function getEntries(container: HTMLElement) {
  const input = container.querySelector<HTMLInputElement>(
    'input[name="entries"]',
  );

  expect(input).not.toBeNull();
  return JSON.parse(input?.value ?? "[]") as Array<{
    studentId: string;
    status: string;
    remarks: string | null;
  }>;
}

describe("AttendanceRosterForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("marks only unrecorded students as editable for class teachers", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <AttendanceRosterForm
        classId={CLASS_ID}
        sectionId={SECTION_ID}
        date={DATE}
        students={students}
        canEdit
        canCorrect={false}
      />,
    );

    expect(
      screen.getByText(/Some students already have recorded attendance/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", {
        name: "Attendance status for Sara Khan",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "Remarks for Sara Khan" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", {
        name: "Attendance status for Omar Khan",
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("Present", { selector: "[data-slot='badge']" }),
    ).toBeInTheDocument();
    expect(screen.getByText("On time")).toBeInTheDocument();

    expect(getEntries(container)).toEqual([
      {
        studentId: students[0]?.id,
        status: "present",
        remarks: null,
      },
    ]);

    await user.selectOptions(
      screen.getByRole("combobox", {
        name: "Attendance status for Sara Khan",
      }),
      "absent",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Remarks for Sara Khan" }),
      "Sick leave",
    );

    expect(getEntries(container)).toEqual([
      {
        studentId: students[0]?.id,
        status: "absent",
        remarks: "Sick leave",
      },
    ]);
  });

  it("shows a read-only recorded notice when every student is already marked", () => {
    render(
      <AttendanceRosterForm
        classId={CLASS_ID}
        sectionId={SECTION_ID}
        date={DATE}
        students={[students[1]!]}
        canEdit
        canCorrect={false}
      />,
    );

    expect(
      screen.getByText(
        /Attendance for this class and date has already been recorded/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Save attendance" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("combobox"),
    ).not.toBeInTheDocument();
  });

  it("renders guest previews read-only with unrecorded students marked as not recorded", () => {
    render(
      <AttendanceRosterForm
        classId={CLASS_ID}
        sectionId={SECTION_ID}
        date={DATE}
        students={[students[0]!]}
        canEdit={false}
        canCorrect={false}
      />,
    );

    expect(screen.getByText("Not recorded")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Save attendance" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: "Remarks for Sara Khan" }),
    ).not.toBeInTheDocument();
  });

  it("lets admins edit all rows including previously recorded attendance", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <AttendanceRosterForm
        classId={CLASS_ID}
        sectionId={SECTION_ID}
        date={DATE}
        students={students}
        canEdit
        canCorrect
      />,
    );

    expect(
      screen.getByText(/Saving changes will update existing entries/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", {
        name: "Attendance status for Omar Khan",
      }),
    ).toHaveValue("present");

    await user.selectOptions(
      screen.getByRole("combobox", {
        name: "Attendance status for Omar Khan",
      }),
      "late",
    );

    expect(getEntries(container)).toEqual([
      {
        studentId: students[0]?.id,
        status: "present",
        remarks: null,
      },
      {
        studentId: students[1]?.id,
        status: "late",
        remarks: "On time",
      },
    ]);
    expect(
      screen.getByRole("button", { name: "Save attendance" }),
    ).toBeInTheDocument();
  });
});
