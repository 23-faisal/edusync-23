import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigationState = vi.hoisted(() => ({
  pathname: "/fees",
  searchParams: new URLSearchParams(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

const createFeeCategoryAction = vi.hoisted(() => vi.fn());
const createFeeStructureAction = vi.hoisted(() => vi.fn());
const deleteFeeCategoryAction = vi.hoisted(() => vi.fn());
const deleteFeeStructureAction = vi.hoisted(() => vi.fn());
const updateFeeCategoryAction = vi.hoisted(() => vi.fn());
const updateFeeStructureAction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/fees/actions", () => ({
  createFeeCategoryAction,
  createFeeStructureAction,
  deleteFeeCategoryAction,
  deleteFeeStructureAction,
  updateFeeCategoryAction,
  updateFeeStructureAction,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => navigationState.pathname,
  useSearchParams: () => navigationState.searchParams,
  useRouter: () => ({
    replace: navigationState.replace,
    refresh: navigationState.refresh,
    push: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

import { FeeSetupManager } from "@/components/fees/FeeSetupManager";
import type {
  FeeCategoryRow,
  FeeClassOption,
  FeeSessionOption,
  FeeStructureRow,
} from "@/lib/fees/types";

const CATEGORY_ID = "11111111-1111-4111-8111-111111111111";
const SESSION_ID = "22222222-2222-4222-8222-222222222222";
const CLASS_ID = "33333333-3333-4333-8333-333333333333";
const STRUCTURE_ID = "44444444-4444-4444-8444-444444444444";

const categories: FeeCategoryRow[] = [
  {
    id: CATEGORY_ID,
    name: "Admission Fee",
    description: "One-time admission charge",
    isActive: true,
    structureCount: 1,
  },
];

const structures: FeeStructureRow[] = [
  {
    id: STRUCTURE_ID,
    categoryId: CATEGORY_ID,
    categoryName: "Admission Fee",
    academicSessionId: SESSION_ID,
    academicSessionName: "2026-2027",
    classId: CLASS_ID,
    className: "Grade 1",
    name: "Grade 1 Monthly Tuition",
    amount: 1200,
    frequency: "monthly",
    dueDate: "2026-10-10",
    isActive: true,
  },
];

const sessions: FeeSessionOption[] = [
  { id: SESSION_ID, name: "2026-2027", isActive: true },
];

const classes: FeeClassOption[] = [
  {
    id: CLASS_ID,
    name: "Grade 1",
    academicSessionId: SESSION_ID,
    academicSessionName: "2026-2027",
  },
];

describe("FeeSetupManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    navigationState.searchParams = new URLSearchParams();
  });

  it("renders categories and structures read-only for admins", async () => {
    const user = userEvent.setup();

    render(
      <FeeSetupManager
        categories={categories}
        structures={structures}
        sessions={sessions}
        classes={classes}
        canManage={false}
      />,
    );

    expect(screen.getByText("Admission Fee")).toBeInTheDocument();
    expect(screen.getByText("One-time admission charge")).toBeInTheDocument();
    expect(screen.getAllByText("Active").length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: /Add fee category/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Edit Admission Fee" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Fee structures/i }));

    expect(screen.getByText("Grade 1 Monthly Tuition")).toBeInTheDocument();
    expect(screen.getByText("$1,200.00")).toBeInTheDocument();
    expect(screen.getByText("Monthly")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Add fee structure/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Edit Grade 1 Monthly Tuition" }),
    ).not.toBeInTheDocument();
  });

  it("renders management dialogs and delete controls for accounts users", async () => {
    const user = userEvent.setup();

    render(
      <FeeSetupManager
        categories={categories}
        structures={structures}
        sessions={sessions}
        classes={classes}
        canManage
      />,
    );

    expect(
      screen.getByRole("button", { name: /Add fee category/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Edit Admission Fee" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Delete Admission Fee" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Fee structures/i }));

    expect(
      screen.getByRole("button", { name: /Add fee structure/i }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Edit Grade 1 Monthly Tuition" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Delete Grade 1 Monthly Tuition" }),
    ).toBeInTheDocument();
  });

  it("disables adding structures until a category and session exist", async () => {
    const user = userEvent.setup();

    render(
      <FeeSetupManager
        categories={[]}
        structures={[]}
        sessions={[]}
        classes={[]}
        canManage
      />,
    );

    await user.click(screen.getByRole("tab", { name: /Fee structures/i }));

    expect(
      screen.getByRole("button", { name: /Add fee structure/i }),
    ).toBeDisabled();
  });
});
