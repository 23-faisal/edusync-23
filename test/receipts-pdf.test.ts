import { describe, expect, it } from "vitest";

import type { PortalReceipt } from "@/lib/portal/queries";
import {
  buildReceiptPdf,
  getReceiptPdfFilename,
} from "@/lib/receipts/pdf";
import { parseFeeReceiptSnapshot } from "@/lib/receipts/snapshot";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const STUDENT_ID = "22222222-2222-4222-8222-222222222222";

const receipt: PortalReceipt = {
  id: "33333333-3333-4333-8333-333333333333",
  receiptNumber: "RCPT-2026-ABCD1234",
  transactionType: "refund",
  relatedPaymentId: "44444444-4444-4444-8444-444444444444",
  relatedReceiptNumber: "RCPT-2026-ORIGINAL",
  amount: 150,
  method: "bank_transfer",
  paidAt: "2026-12-02T10:00:00.000Z",
  reference: "REF-2",
  notes: "Partial refund (approved)",
  schoolName: "EduSync 23",
  schoolCode: "EDUSYNC23",
  studentId: STUDENT_ID,
  studentName: "Sara Khan",
  admissionNumber: "ADM-2026-0001",
  className: "Grade 1",
  sectionName: "A",
  categoryName: "Monthly Fee",
  structureName: "Grade 1 Monthly Tuition",
  academicSessionName: "2026-2027",
  invoiceNumber: "INV-2026-0001",
  feeAmountDue: 1200,
  feeDiscount: 200,
  netDue: 1000,
  balanceAfter: 750,
  feeStatusAfter: "partial",
  invoiceStatusAfter: "partially_paid",
  recordedByName: "Amina Accounts",
  receiptSnapshot: {
    receiptNumber: "RCPT-2026-ABCD1234",
    transactionType: "refund",
    schoolId: SCHOOL_ID,
    schoolName: "EduSync 23",
    schoolCode: "EDUSYNC23",
    studentId: STUDENT_ID,
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    className: "Grade 1",
    sectionName: "A",
    studentFeeId: "55555555-5555-4555-8555-555555555555",
    categoryName: "Monthly Fee",
    structureName: "Grade 1 Monthly Tuition",
    academicSessionName: "2026-2027",
    feeAmountDue: 1200,
    feeDiscount: 200,
    netDue: 1000,
    dueDate: "2026-10-10",
    invoiceNumber: "INV-2026-0001",
    amount: 150,
    method: "bank_transfer",
    paidAt: "2026-12-02T10:00:00.000Z",
    reference: "REF-2",
    notes: "Partial refund (approved)",
    recordedBy: {
      id: "66666666-6666-4666-8666-666666666666",
      name: "Amina Accounts",
      role: "accounts",
    },
    relatedPaymentId: "44444444-4444-4444-8444-444444444444",
    relatedReceiptNumber: "RCPT-2026-ORIGINAL",
    balanceAfter: 750,
    feeStatusAfter: "partial",
    invoiceStatusAfter: "partially_paid",
  },
};

describe("receipt PDF generation", () => {
  it("generates a valid immutable receipt PDF with transaction and snapshot details", () => {
    const bytes = buildReceiptPdf(receipt);
    const text = new TextDecoder().decode(bytes);

    expect(text.startsWith("%PDF-1.4\n")).toBe(true);
    expect(text).toContain("EduSync 23");
    expect(text).toContain("EDUSYNC23 - FEE REFUND RECEIPT");
    expect(text).toContain("RCPT-2026-ABCD1234");
    expect(text).toContain("Sara Khan \\(ADM-2026-0001\\)");
    expect(text).toContain("Monthly Fee");
    expect(text).toContain("Grade 1 Monthly Tuition");
    expect(text).toContain("RCPT-2026-ORIGINAL");
    expect(text).toContain("Amina Accounts");
    expect(text).toContain("Partial refund \\(approved\\)");
    expect(text).toContain("Balance after transaction: $750.00");
    expect(text).toContain("xref\n0 7\n");
    expect(text).toContain("0000000000 65535 f \n");
    expect(text).toMatch(/startxref\n\d+\n%%EOF\n$/);
  });

  it("builds payment and void titles and safe filenames", () => {
    const paymentPdf = new TextDecoder().decode(
      buildReceiptPdf({
        ...receipt,
        transactionType: "payment",
        relatedPaymentId: null,
        relatedReceiptNumber: null,
      }),
    );
    expect(paymentPdf).toContain("FEE PAYMENT RECEIPT");
    expect(paymentPdf).toContain("Amount paid: $150.00");
    expect(paymentPdf).not.toContain("Original receipt:");

    const voidPdf = new TextDecoder().decode(
      buildReceiptPdf({ ...receipt, transactionType: "void" }),
    );
    expect(voidPdf).toContain("PAYMENT VOID RECEIPT");
    expect(voidPdf).toContain("Amount voided: $150.00");

    expect(getReceiptPdfFilename("RCPT-2026-ABCD1234")).toBe(
      "receipt-RCPT-2026-ABCD1234.pdf",
    );
    expect(getReceiptPdfFilename("RCPT/2026 bad")).toBe(
      "receipt-RCPT_2026_bad.pdf",
    );
    expect(getReceiptPdfFilename("")).toBe("receipt-receipt.pdf");
  });

  it("parses only complete receipt snapshots and handles legacy empty snapshots", () => {
    expect(parseFeeReceiptSnapshot(receipt.receiptSnapshot)).toEqual(
      receipt.receiptSnapshot,
    );
    expect(parseFeeReceiptSnapshot({})).toBeNull();
    expect(parseFeeReceiptSnapshot(null)).toBeNull();
    expect(parseFeeReceiptSnapshot([])).toBeNull();
    expect(
      parseFeeReceiptSnapshot({
        receiptNumber: "RCPT-1",
        transactionType: "payment",
      }),
    ).toBeNull();
    expect(
      parseFeeReceiptSnapshot({
        ...receipt.receiptSnapshot,
        transactionType: "unknown",
      }),
    ).toBeNull();
  });
});
