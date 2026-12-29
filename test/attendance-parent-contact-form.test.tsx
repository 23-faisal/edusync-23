import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const logParentContactAction = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
const toastSuccess = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());

vi.mock("@/lib/attendance/parent-contact-actions", () => ({
  logParentContactAction,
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

import { ParentContactForm } from "@/components/attendance/ParentContactForm";

const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const ALERT_ID = "22222222-2222-4222-8222-222222222222";

describe("ParentContactForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("submits a manual parent contact attempt and refreshes the history", async () => {
    const user = userEvent.setup();
    logParentContactAction.mockResolvedValueOnce({
      status: "success",
      message: "Parent contact logged.",
    });

    const { container } = render(
      <ParentContactForm
        studentId={STUDENT_ID}
        alertId={ALERT_ID}
        parentName="Ayesha Khan"
      />,
    );

    expect(
      screen.getByText(/Record a manual call, message, or meeting with Ayesha Khan/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Phone call" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "In-person meeting" }),
    ).toBeInTheDocument();

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Contact method" }),
      "meeting",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Contact note" }),
      "Met the parent at the school office.",
    );
    await user.click(
      screen.getByRole("button", { name: "Log contact attempt" }),
    );

    await waitFor(() => {
      expect(logParentContactAction).toHaveBeenCalledTimes(1);
    });

    const formData = logParentContactAction.mock.calls[0]?.[1] as FormData;
    expect(formData.get("studentId")).toBe(STUDENT_ID);
    expect(formData.get("alertId")).toBe(ALERT_ID);
    expect(formData.get("method")).toBe("meeting");
    expect(formData.get("note")).toBe("Met the parent at the school office.");

    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith("Parent contact logged.");
      expect(refresh).toHaveBeenCalled();
    });

    const hiddenInputs = container.querySelectorAll("input[type='hidden']");
    expect(Array.from(hiddenInputs).map((input) => input.getAttribute("name"))).toEqual([
      "studentId",
      "alertId",
    ]);
  });

  it("reports action errors without refreshing", async () => {
    const user = userEvent.setup();
    logParentContactAction.mockResolvedValueOnce({
      status: "error",
      message: "Unable to log the parent contact. Please try again.",
      fieldErrors: { note: "Enter a note." },
    });

    render(<ParentContactForm studentId={STUDENT_ID} />);

    await user.type(
      screen.getByRole("textbox", { name: "Contact note" }),
      "Short note",
    );
    await user.click(
      screen.getByRole("button", { name: "Log contact attempt" }),
    );

    await waitFor(() => {
      expect(
        toastError,
      ).toHaveBeenCalledWith(
        "Unable to log the parent contact. Please try again.",
      );
    });
    expect(screen.getByText("Enter a note.")).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox", { name: "Contact note" })).toBeInTheDocument();
  });
});
