import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  PageLoadingState,
  TableLoadingState,
} from "@/components/shared/LoadingStates";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";

describe("shared UI state components", () => {
  it("renders a page header with description and actions", () => {
    render(
      <PageHeader
        eyebrow="Academics"
        title="Classes"
        description="Manage school classes."
        actions={<Button>Add class</Button>}
      />,
    );

    expect(screen.getByRole("heading", { name: "Classes" })).toBeInTheDocument();
    expect(screen.getByText("Academics")).toBeInTheDocument();
    expect(screen.getByText("Manage school classes.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add class" })).toBeInTheDocument();
  });

  it("renders an empty state with optional action", () => {
    render(
      <EmptyState
        title="No students yet"
        description="Add a student to get started."
        action={<Button>Add student</Button>}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "No students yet" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Add a student to get started.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add student" }),
    ).toBeInTheDocument();
  });

  it("renders an error state as an alert", () => {
    render(<ErrorState title="Could not load data" />);

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Could not load data" }),
    ).toBeInTheDocument();
  });

  it("renders accessible loading skeletons", () => {
    render(
      <>
        <PageLoadingState />
        <TableLoadingState rows={2} columns={3} />
      </>,
    );

    expect(
      screen.getByLabelText("Loading page"),
    ).toHaveAttribute("aria-busy", "true");
    expect(
      screen.getByLabelText("Loading table data"),
    ).toHaveAttribute("aria-busy", "true");
  });

  it("opens and confirms a confirmation dialog", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(
      <ConfirmDialog
        trigger={<Button>Delete class</Button>}
        title="Delete class?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={onConfirm}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Delete class" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("shows an error message when confirmation fails", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn().mockRejectedValueOnce(new Error("failed"));

    render(
      <ConfirmDialog
        trigger={<Button>Archive class</Button>}
        title="Archive class?"
        description="The class will be hidden."
        confirmLabel="Archive"
        onConfirm={onConfirm}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Archive class" }));
    await user.click(screen.getByRole("button", { name: "Archive" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong. Please try again.",
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
