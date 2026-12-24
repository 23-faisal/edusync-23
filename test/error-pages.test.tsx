import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import AppError from "@/app/error";
import GlobalError from "@/app/global-error";
import NotFound from "@/app/not-found";

describe("error and not-found pages", () => {
  it("renders the not-found page with navigation links", () => {
    render(<NotFound />);

    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to dashboard" }),
    ).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in",
    );
  });

  it("renders the route error boundary and retries on demand", async () => {
    const user = userEvent.setup();
    const retry = vi.fn();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      render(
        <AppError
          error={Object.assign(new Error("boom"), { digest: "abc123" })}
          unstable_retry={retry}
        />,
      );

      expect(
        screen.getByRole("heading", { name: "Something went wrong" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Reference: abc123")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Try again" }));
      expect(retry).toHaveBeenCalledTimes(1);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("renders the global error boundary with its own document", () => {
    const markup = renderToStaticMarkup(
      <GlobalError
        error={new Error("critical")}
        unstable_retry={vi.fn()}
      />,
    );

    expect(markup).toContain("<html");
    expect(markup).toContain("<body");
    expect(markup).toContain("Application error");
    expect(markup).toContain("Reload app");
  });
});
