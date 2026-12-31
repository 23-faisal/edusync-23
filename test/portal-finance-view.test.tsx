import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StudentPortalSections } from "@/components/portal/StudentPortalSections";
import type { PortalStudentRecord } from "@/lib/portal/queries";

const STUDENT_ID = "22222222-2222-4222-8222-222222222222";
const STUDENT_USER_ID = "44444444-4444-4444-8444-444444444444";

const record: PortalStudentRecord = {
  profile: {
    id: STUDENT_ID,
    userId: STUDENT_USER_ID,
    name: "Sara Khan",
    username: "sara.khan",
    email: "sara.khan@edusync23.local",
    admissionNumber: "ADM-2026-0001",
    className: "Grade 6",
    sectionName: "A",
    academicSessionName: "2026-2027",
    dateOfBirth: "2014-01-01",
    admissionDate: "2026-01-05",
    phone: null,
    address: null,
    status: "active",
  },
  attendance: {
    records: [],
    summary: { total: 0, present: 0, absent: 0, late: 0, excused: 0 },
  },
  results: [],
  marks: [],
  fees: [
    {
      id: "fee-overdue",
      categoryName: "Monthly Fee",
      structureName: "Grade 1 Monthly Tuition",
      academicSessionName: "2026-2027",
      amountDue: 1200,
      discount: 200,
      netDue: 1000,
      paidAmount: 500,
      balance: 500,
      dueDate: "2026-01-10",
      status: "partial",
    },
    {
      id: "fee-upcoming",
      categoryName: "Cultural Fee",
      structureName: "Cultural Activity",
      academicSessionName: "2026-2027",
      amountDue: 300,
      discount: 0,
      netDue: 300,
      paidAmount: 150,
      balance: 150,
      dueDate: "2026-02-10",
      status: "pending",
    },
  ],
  payments: [
    {
      id: "pay-1",
      receiptNumber: "RCPT-2026-0001",
      transactionType: "payment",
      relatedPaymentId: null,
      amount: 650,
      method: "cash",
      paidAt: "2026-01-05T10:00:00.000Z",
      reference: "REF-1",
      notes: "Paid at front desk",
      studentFeeId: "fee-overdue",
      categoryName: "Monthly Fee",
      structureName: "Grade 1 Monthly Tuition",
    },
    {
      id: "refund-1",
      receiptNumber: "RCPT-2026-0002",
      transactionType: "refund",
      relatedPaymentId: "pay-1",
      amount: 40,
      method: "cash",
      paidAt: "2026-01-07T10:00:00.000Z",
      reference: null,
      notes: "Partial refund",
      studentFeeId: "fee-overdue",
      categoryName: "Monthly Fee",
      structureName: "Grade 1 Monthly Tuition",
    },
  ],
};

describe("StudentPortalSections finance views", () => {
  it("renders fee breakdown, discounts, dues, and overdue details", () => {
    render(<StudentPortalSections record={record} today="2026-01-31" />);

    expect(
      screen.getByRole("columnheader", { name: "Amount due" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Discount" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Net due" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Net billed")).toBeInTheDocument();
    expect(screen.getByText("Discounts")).toBeInTheDocument();
    expect(screen.getByText("1 overdue item")).toBeInTheDocument();

    const overdueRow = screen
      .getByText("Grade 1 Monthly Tuition · 2026-2027")
      .closest("tr");
    const upcomingRow = screen
      .getByText("Cultural Activity · 2026-2027")
      .closest("tr");

    expect(overdueRow).not.toBeNull();
    expect(upcomingRow).not.toBeNull();
    expect(within(overdueRow!).getByText("Overdue")).toBeInTheDocument();
    expect(
      within(upcomingRow!).queryByText("Overdue"),
    ).not.toBeInTheDocument();
    expect(within(overdueRow!).getByText("$1,200.00")).toBeInTheDocument();
    expect(within(overdueRow!).getByText("$200.00")).toBeInTheDocument();
    expect(within(overdueRow!).getByText("$1,000.00")).toBeInTheDocument();
  });

  it("renders payment history with signed transactions and direct receipt downloads", () => {
    render(<StudentPortalSections record={record} today="2026-01-31" />);

    expect(screen.getByText("RCPT-2026-0001")).toBeInTheDocument();
    expect(screen.getByText("RCPT-2026-0002")).toBeInTheDocument();
    expect(screen.getByText("-$40.00")).toBeInTheDocument();
    expect(screen.getByText("Ref: REF-1")).toBeInTheDocument();
    expect(screen.getByText("Partial refund")).toBeInTheDocument();

    const downloadLinks = screen.getAllByRole("link", {
      name: /Download PDF/i,
    });

    expect(downloadLinks).toHaveLength(2);
    expect(downloadLinks[0]).toHaveAttribute(
      "href",
      "/receipts/pay-1/download",
    );
    expect(downloadLinks[1]).toHaveAttribute(
      "href",
      "/receipts/refund-1/download",
    );

    const viewReceiptLinks = screen.getAllByRole("link", {
      name: /View receipt/i,
    });

    expect(viewReceiptLinks[0]).toHaveAttribute("href", "/receipts/pay-1");
    expect(viewReceiptLinks[1]).toHaveAttribute(
      "href",
      "/receipts/refund-1",
    );
    expect(
      screen.getByRole("link", { name: "Original receipt" }),
    ).toHaveAttribute("href", "/receipts/pay-1");
  });

  it("renders empty finance states for a student without dues or payments", () => {
    render(
      <StudentPortalSections
        record={{ ...record, fees: [], payments: [] }}
        today="2026-01-31"
      />,
    );

    expect(screen.getByText("No fee records yet")).toBeInTheDocument();
    expect(screen.getByText("No payments recorded yet")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Download PDF/i }),
    ).not.toBeInTheDocument();
  });
});
