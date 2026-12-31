import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigationState = vi.hoisted(() => ({
  pathname: "/payments",
  searchParams: new URLSearchParams(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

const recordFeePaymentAction = vi.hoisted(() => vi.fn());
const recordFeeRefundAction = vi.hoisted(() => vi.fn());
const voidFeePaymentAction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/payments/actions", () => ({
  recordFeePaymentAction,
  recordFeeRefundAction,
  voidFeePaymentAction,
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

import { PaymentsManager } from "@/components/payments/PaymentsManager";
import type {
  FeeLedgerRow,
  StudentFeeRow,
} from "@/lib/fees/types";

const FEE_ID = "11111111-1111-4111-8111-111111111111";
const FEE_TWO_ID = "22222222-2222-4222-8222-222222222222";
const PAYMENT_ID = "33333333-3333-4333-8333-333333333333";
const REFUND_ID = "44444444-4444-4444-8444-444444444444";

const fees: StudentFeeRow[] = [
  {
    id: FEE_ID,
    studentId: "55555555-5555-4555-8555-555555555555",
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    classId: "66666666-6666-4666-8666-666666666666",
    className: "Grade 1",
    sectionName: "A",
    feeStructureId: "77777777-7777-4777-8777-777777777777",
    structureName: "Grade 1 Monthly Tuition",
    categoryName: "Monthly Fee",
    frequency: "monthly",
    academicSessionName: "2026-2027",
    amountDue: 1200,
    discount: 200,
    netDue: 1000,
    paidAmount: 500,
    balance: 500,
    dueDate: "2026-10-10",
    status: "partial",
    invoiceNumber: "INV-2026-0001",
  },
  {
    id: FEE_TWO_ID,
    studentId: "88888888-8888-4888-8888-888888888888",
    studentName: "Ali Khan",
    admissionNumber: "ADM-2026-0002",
    classId: null,
    className: null,
    sectionName: null,
    feeStructureId: "77777777-7777-4777-8777-777777777777",
    structureName: "Grade 1 Monthly Tuition",
    categoryName: "Monthly Fee",
    frequency: "monthly",
    academicSessionName: "2026-2027",
    amountDue: 1200,
    discount: 0,
    netDue: 1200,
    paidAmount: 1200,
    balance: 0,
    dueDate: "2026-10-10",
    status: "paid",
    invoiceNumber: "INV-2026-0002",
  },
];

const transactions: FeeLedgerRow[] = [
  {
    id: PAYMENT_ID,
    receiptNumber: "RCPT-2026-AAAA",
    transactionType: "payment",
    amount: 500,
    method: "cash",
    paidAt: "2026-12-01T10:00:00.000Z",
    reference: "REF-1",
    notes: null,
    studentFeeId: FEE_ID,
    studentId: "55555555-5555-4555-8555-555555555555",
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    className: "Grade 1",
    sectionName: "A",
    categoryName: "Monthly Fee",
    structureName: "Grade 1 Monthly Tuition",
    academicSessionName: "2026-2027",
    invoiceNumber: "INV-2026-0001",
    relatedPaymentId: null,
    relatedReceiptNumber: null,
    recordedById: "99999999-9999-4999-8999-999999999999",
    recordedByName: "Amina Accounts",
    reversibleAmount: 300,
  },
  {
    id: REFUND_ID,
    receiptNumber: "RCPT-2026-BBBB",
    transactionType: "refund",
    amount: 200,
    method: "cash",
    paidAt: "2026-12-02T10:00:00.000Z",
    reference: null,
    notes: "Partial refund",
    studentFeeId: FEE_ID,
    studentId: "55555555-5555-4555-8555-555555555555",
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    className: "Grade 1",
    sectionName: "A",
    categoryName: "Monthly Fee",
    structureName: "Grade 1 Monthly Tuition",
    academicSessionName: "2026-2027",
    invoiceNumber: "INV-2026-0001",
    relatedPaymentId: PAYMENT_ID,
    relatedReceiptNumber: "RCPT-2026-AAAA",
    recordedById: "99999999-9999-4999-8999-999999999999",
    recordedByName: "Amina Accounts",
    reversibleAmount: 0,
  },
];

function renderManager(overrides: {
  canRecordPayments?: boolean;
  canRecordRefunds?: boolean;
  fees?: StudentFeeRow[];
  transactions?: FeeLedgerRow[];
} = {}) {
  return render(
    <PaymentsManager
      fees={overrides.fees ?? fees}
      transactions={overrides.transactions ?? transactions}
      canRecordPayments={overrides.canRecordPayments ?? false}
      canRecordRefunds={overrides.canRecordRefunds ?? false}
    />,
  );
}

describe("PaymentsManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    navigationState.searchParams = new URLSearchParams();
  });

  it("shows the immutable ledger read-only without recording or reversal actions", () => {
    renderManager();

    expect(screen.getByText("RCPT-2026-AAAA")).toBeInTheDocument();
    expect(screen.getByText("RCPT-2026-BBBB")).toBeInTheDocument();
    expect(screen.getByText("Reverses RCPT-2026-AAAA")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Record payment/i })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Refund payment/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Void payment/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Ledger entries cannot be edited or deleted/i)).toBeInTheDocument();
  });

  it("allows accounts users to open payment, refund, and void dialogs", async () => {
    const user = userEvent.setup();
    renderManager({ canRecordPayments: true, canRecordRefunds: true });

    await user.click(screen.getByRole("button", { name: /Record payment/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText("Student fee")).toBeInTheDocument();
    expect(screen.getByLabelText("Amount")).toBeInTheDocument();
    expect(screen.getByLabelText("Payment method")).toBeInTheDocument();
    expect(screen.getByLabelText("Paid at (optional)")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    const refundButton = screen.getByRole("button", {
      name: "Refund payment RCPT-2026-AAAA",
    });
    const voidButton = screen.getByRole("button", {
      name: "Void payment RCPT-2026-AAAA",
    });
    expect(refundButton).toBeEnabled();
    expect(voidButton).toBeEnabled();
    expect(
      screen.queryByRole("button", {
        name: "Refund payment RCPT-2026-BBBB",
      }),
    ).not.toBeInTheDocument();

    await user.click(refundButton);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText("Refund amount")).toHaveValue(300);
    expect(screen.getByLabelText("Refund method")).toHaveValue("cash");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(voidButton);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText("Void reason")).toBeInTheDocument();
  });

  it("disables payment recording when no fee has an outstanding balance", () => {
    renderManager({
      canRecordPayments: true,
      canRecordRefunds: true,
      fees: [fees[1]!],
    });

    expect(
      screen.getByRole("button", { name: /Record payment/i }),
    ).toBeDisabled();
  });
});
