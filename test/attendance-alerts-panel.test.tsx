import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const setAttendanceAlertReadStateAction = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
const toastSuccess = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());

vi.mock("@/lib/attendance/alert-actions", () => ({
  setAttendanceAlertReadStateAction,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: toastSuccess,
    error: toastError,
  },
}));

import { AttendanceAlertsPanel } from "@/components/attendance/AttendanceAlertsPanel";
import type { AttendanceAlertRecord } from "@/lib/attendance/alert-queries";

const ALERT_ID = "11111111-1111-4111-8111-111111111111";

function buildAlert(
  overrides: Partial<AttendanceAlertRecord> = {},
): AttendanceAlertRecord {
  return {
    id: ALERT_ID,
    schoolId: "22222222-2222-4222-8222-222222222222",
    studentId: "33333333-3333-4333-8333-333333333333",
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    classId: "44444444-4444-4444-8444-444444444444",
    sectionId: "55555555-5555-4555-8555-555555555555",
    className: "Grade 1",
    sectionName: "A",
    recipientUserId: "66666666-6666-4666-8666-666666666666",
    recipientName: "Class Teacher",
    rule: "consecutive",
    month: "2026-09",
    threshold: 2,
    absenceCount: 2,
    triggerDate: "2026-09-14",
    readAt: null,
    createdAt: "2026-09-14T08:00:00.000Z",
    updatedAt: "2026-09-14T08:00:00.000Z",
    ...overrides,
  };
}

describe("AttendanceAlertsPanel", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("renders an empty state when there are no alerts", () => {
    render(<AttendanceAlertsPanel alerts={[]} />);

    expect(screen.getByText("No absence alerts")).toBeInTheDocument();
    expect(screen.getByText("0 unread")).toBeInTheDocument();
  });

  it("renders alert details and marks an unread alert as read", async () => {
    const user = userEvent.setup();
    setAttendanceAlertReadStateAction.mockResolvedValueOnce({
      status: "success",
      message: "Absence alert marked as read.",
    });

    render(<AttendanceAlertsPanel alerts={[buildAlert()]} />);

    expect(screen.getByText("Sara Khan")).toBeInTheDocument();
    expect(screen.getByText(/ADM-2026-0001/)).toBeInTheDocument();
    expect(
      screen.getByText(/2 consecutive school days absent/),
    ).toBeInTheDocument();
    expect(screen.getByText(/September 2026/)).toBeInTheDocument();
    expect(screen.getByText(/Assigned to Class Teacher/)).toBeInTheDocument();
    expect(screen.getByText("1 unread")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Contact parent" }),
    ).toHaveAttribute(
      "href",
      `/attendance-follow-up?studentId=${buildAlert().studentId}&alertId=${ALERT_ID}`,
    );

    await user.click(screen.getByRole("button", { name: "Mark read" }));

    expect(setAttendanceAlertReadStateAction).toHaveBeenCalledWith({
      alertId: ALERT_ID,
      read: true,
    });
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith(
        "Absence alert marked as read.",
      );
      expect(refresh).toHaveBeenCalled();
    });
  });

  it("marks a read alert as unread and reports action errors", async () => {
    const user = userEvent.setup();
    setAttendanceAlertReadStateAction.mockResolvedValueOnce({
      status: "error",
      message: "Alert could not be updated.",
    });

    render(
      <AttendanceAlertsPanel
        alerts={[
          buildAlert({
            readAt: "2026-09-14T10:00:00.000Z",
            rule: "monthly",
            absenceCount: 3,
            threshold: 3,
          }),
        ]}
      />,
    );

    expect(screen.getByText("0 unread")).toBeInTheDocument();
    expect(
      screen.getByText(/3 absent school days in the month/),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Mark unread" }));

    expect(setAttendanceAlertReadStateAction).toHaveBeenCalledWith({
      alertId: ALERT_ID,
      read: false,
    });
    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(
        "Alert could not be updated.",
      );
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("hides read-state controls in guest read-only mode", () => {
    render(
      <AttendanceAlertsPanel alerts={[buildAlert()]} readOnly />,
    );

    expect(screen.getByText("Preview read-only")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mark read" }),
    ).not.toBeInTheDocument();
  });
});
