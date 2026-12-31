import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigationState = vi.hoisted(() => ({
  pathname: "/student-fees",
  searchParams: new URLSearchParams(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

const assignStudentFeesAction = vi.hoisted(() => vi.fn());
const deleteStudentFeeAction = vi.hoisted(() => vi.fn());
const generateStudentFeesAction = vi.hoisted(() => vi.fn());
const updateStudentFeeAction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/fees/actions", () => ({
  assignStudentFeesAction,
  deleteStudentFeeAction,
  generateStudentFeesAction,
  updateStudentFeeAction,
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

import { StudentFeesManager } from "@/components/fees/StudentFeesManager";
import type {
  FeeClassOption,
  FeeSessionOption,
  StudentFeeRow,
  StudentFeeStructureOption,
  StudentFeeStudentOption,
} from "@/lib/fees/types";

const STRUCTURE_ID = "11111111-1111-4111-8111-111111111111";
const SESSION_ID = "22222222-2222-4222-8222-222222222222";
const CLASS_ID = "33333333-3333-4333-8333-333333333333";
const STUDENT_ONE_ID = "44444444-4444-4444-8444-444444444444";
const STUDENT_TWO_ID = "55555555-5555-4555-8555-555555555555";
const FEE_ONE_ID = "66666666-6666-4666-8666-666666666666";
const FEE_TWO_ID = "77777777-7777-4777-8777-777777777777";

const fees: StudentFeeRow[] = [
  {
    id: FEE_ONE_ID,
    studentId: STUDENT_ONE_ID,
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    classId: CLASS_ID,
    className: "Grade 1",
    sectionName: "A",
    feeStructureId: STRUCTURE_ID,
    structureName: "Grade 1 Monthly Tuition",
    categoryName: "Monthly Fee",
    frequency: "monthly",
    academicSessionName: "2026-2027",
    amountDue: 1200,
    discount: 200,
    netDue: 1000,
    paidAmount: 300,
    balance: 700,
    dueDate: "2026-10-10",
    status: "partial",
    invoiceNumber: "INV-2026-0001",
  },
  {
    id: FEE_TWO_ID,
    studentId: STUDENT_TWO_ID,
    studentName: "Ali Khan",
    admissionNumber: "ADM-2026-0002",
    classId: CLASS_ID,
    className: "Grade 1",
    sectionName: "B",
    feeStructureId: STRUCTURE_ID,
    structureName: "Grade 1 Monthly Tuition",
    categoryName: "Monthly Fee",
    frequency: "monthly",
    academicSessionName: "2026-2027",
    amountDue: 1200,
    discount: 0,
    netDue: 1200,
    paidAmount: 0,
    balance: 1200,
    dueDate: "2026-10-10",
    status: "pending",
    invoiceNumber: "INV-2026-0002",
  },
];

const students: StudentFeeStudentOption[] = [
  {
    id: STUDENT_ONE_ID,
    name: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    classId: CLASS_ID,
    className: "Grade 1",
    sectionName: "A",
  },
  {
    id: STUDENT_TWO_ID,
    name: "Ali Khan",
    admissionNumber: "ADM-2026-0002",
    classId: CLASS_ID,
    className: "Grade 1",
    sectionName: "B",
  },
];

const structures: StudentFeeStructureOption[] = [
  {
    id: STRUCTURE_ID,
    name: "Grade 1 Monthly Tuition",
    categoryName: "Monthly Fee",
    academicSessionId: SESSION_ID,
    academicSessionName: "2026-2027",
    classId: CLASS_ID,
    className: "Grade 1",
    amount: 1200,
    frequency: "monthly",
    dueDate: "2026-10-10",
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

function renderManager(overrides: {
  canManage?: boolean;
  fees?: StudentFeeRow[];
  students?: StudentFeeStudentOption[];
  structures?: StudentFeeStructureOption[];
  sessions?: FeeSessionOption[];
  classes?: FeeClassOption[];
} = {}) {
  return render(
    <StudentFeesManager
      fees={overrides.fees ?? fees}
      students={overrides.students ?? students}
      structures={overrides.structures ?? structures}
      sessions={overrides.sessions ?? sessions}
      classes={overrides.classes ?? classes}
      canManage={overrides.canManage ?? false}
    />,
  );
}

describe("StudentFeesManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    navigationState.searchParams = new URLSearchParams();
  });

  it("renders school fee dues and totals read-only for admins", () => {
    renderManager({ canManage: false });

    expect(screen.getByText("Sara Khan")).toBeInTheDocument();
    expect(screen.getByText("Ali Khan")).toBeInTheDocument();
    expect(screen.getAllByText("Monthly Fee").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Partial").length).toBeGreaterThan(0);
    expect(screen.getByText("Outstanding balance")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Assign fee/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Generate dues/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Edit fee for Sara Khan" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete fee for Sara Khan" }),
    ).not.toBeInTheDocument();
  });

  it("renders assignment, generation, and edit controls for accounts users", async () => {
    const user = userEvent.setup();
    renderManager({ canManage: true });

    expect(
      screen.getByRole("button", { name: /Assign fee/i }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: /Generate dues/i }),
    ).toBeEnabled();

    const editPaidFee = screen.getByRole("button", {
      name: "Edit fee for Sara Khan",
    });
    const deletePaidFee = screen.getByRole("button", {
      name: "Delete fee for Sara Khan",
    });
    expect(editPaidFee).toBeDisabled();
    expect(deletePaidFee).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Edit fee for Ali Khan" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Delete fee for Ali Khan" }),
    ).toBeEnabled();

    await user.click(screen.getByRole("button", { name: /Assign fee/i }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText("Fee structure")).toBeInTheDocument();
    expect(screen.getByLabelText("Due date (optional)")).toBeInTheDocument();
    expect(screen.getByLabelText("Discount (optional)")).toBeInTheDocument();
    expect(screen.getByText("Students")).toBeInTheDocument();
  });

  it("disables assignment and generation when prerequisites are missing", () => {
    renderManager({
      canManage: true,
      students: [],
      structures: [],
      sessions: [],
      classes: [],
    });

    expect(
      screen.getByRole("button", { name: /Assign fee/i }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Generate dues/i }),
    ).toBeDisabled();
  });
});
