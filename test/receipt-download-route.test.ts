import { beforeEach, describe, expect, it, vi } from "vitest";

const getOptionalUser = vi.hoisted(() => vi.fn());
const getOptionalSchoolContext = vi.hoisted(() => vi.fn());
const getAuthorizedReceipt = vi.hoisted(() => vi.fn());
const getAuthorizedReceiptGlobal = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/session", () => ({
  getOptionalUser,
}));
vi.mock("@/lib/schools/context", () => ({
  getOptionalSchoolContext,
}));
vi.mock("@/lib/portal/queries", () => ({
  getAuthorizedReceipt,
  getAuthorizedReceiptGlobal,
}));

import { GET } from "@/app/(dashboard)/receipts/[id]/download/route";
import type { PortalReceipt } from "@/lib/portal/queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const RECEIPT_ID = "22222222-2222-4222-8222-222222222222";

const receipt: PortalReceipt = {
  id: RECEIPT_ID,
  receiptNumber: "RCPT-2026-ABCD1234",
  transactionType: "payment",
  relatedPaymentId: null,
  relatedReceiptNumber: null,
  amount: 500,
  method: "cash",
  paidAt: "2026-12-01T10:00:00.000Z",
  reference: "REF-1",
  notes: null,
  schoolName: "EduSync 23",
  schoolCode: "EDUSYNC23",
  studentId: "33333333-3333-4333-8333-333333333333",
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
  balanceAfter: 500,
  feeStatusAfter: "partial",
  invoiceStatusAfter: "partially_paid",
  recordedByName: "Amina Accounts",
  receiptSnapshot: null,
};

function requestReceipt() {
  return GET(new Request("http://localhost/receipts/123/download"), {
    params: Promise.resolve({ id: RECEIPT_ID }),
  });
}

describe("receipt PDF download route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getOptionalSchoolContext.mockResolvedValue({ schoolId: SCHOOL_ID });
    getAuthorizedReceipt.mockResolvedValue(receipt);
    getAuthorizedReceiptGlobal.mockResolvedValue(null);
  });

  it("returns 401 for unauthenticated requests", async () => {
    getOptionalUser.mockResolvedValue(null);

    const response = await requestReceipt();

    expect(response.status).toBe(401);
    expect(response.headers.get("content-type")).toContain("text/plain");
    expect(getOptionalSchoolContext).not.toHaveBeenCalled();
    expect(getAuthorizedReceipt).not.toHaveBeenCalled();
  });

  it("returns 403 for roles without receipt download permission", async () => {
    getOptionalUser.mockResolvedValue({
      id: "teacher-user",
      role: "teacher",
    });

    const response = await requestReceipt();

    expect(response.status).toBe(403);
    expect(getAuthorizedReceipt).not.toHaveBeenCalled();
  });

  it("returns 404 when the receipt is absent or unauthorized", async () => {
    getOptionalUser.mockResolvedValue({
      id: "student-user",
      role: "student",
    });
    getAuthorizedReceipt.mockResolvedValue(null);

    const response = await requestReceipt();

    expect(response.status).toBe(404);
    expect(getAuthorizedReceipt).toHaveBeenCalledWith(
      SCHOOL_ID,
      { id: "student-user", role: "student" },
      RECEIPT_ID,
    );
    expect(getAuthorizedReceiptGlobal).not.toHaveBeenCalled();
  });

  it("downloads an authorized receipt as an attachment PDF", async () => {
    getOptionalUser.mockResolvedValue({
      id: "student-user",
      role: "student",
    });

    const response = await requestReceipt();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="receipt-RCPT-2026-ABCD1234.pdf"',
    );
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const pdf = new TextDecoder().decode(
      new Uint8Array(await response.arrayBuffer()),
    );
    expect(pdf).toContain("%PDF-1.4");
    expect(pdf).toContain("RCPT-2026-ABCD1234");
    expect(pdf).toContain("Sara Khan");
  });

  it("downloads a linked child's receipt for an authorized parent", async () => {
    getOptionalUser.mockResolvedValue({
      id: "parent-user",
      role: "parent",
    });

    const response = await requestReceipt();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(getAuthorizedReceipt).toHaveBeenCalledWith(
      SCHOOL_ID,
      { id: "parent-user", role: "parent" },
      RECEIPT_ID,
    );
    expect(getAuthorizedReceiptGlobal).not.toHaveBeenCalled();
  });

  it("returns 404 when a parent or student requests another family's receipt", async () => {
    getOptionalUser.mockResolvedValue({
      id: "parent-user",
      role: "parent",
    });
    getAuthorizedReceipt.mockResolvedValue(null);

    const response = await requestReceipt();

    expect(response.status).toBe(404);
    expect(getAuthorizedReceipt).toHaveBeenCalledWith(
      SCHOOL_ID,
      { id: "parent-user", role: "parent" },
      RECEIPT_ID,
    );
    expect(getAuthorizedReceiptGlobal).not.toHaveBeenCalled();
  });

  it("allows super admins to fall back to global receipt lookup", async () => {
    getOptionalUser.mockResolvedValue({
      id: "super-admin-user",
      role: "super_admin",
    });
    getAuthorizedReceipt.mockResolvedValue(null);
    getAuthorizedReceiptGlobal.mockResolvedValue(receipt);

    const response = await requestReceipt();

    expect(response.status).toBe(200);
    expect(getAuthorizedReceiptGlobal).toHaveBeenCalledWith(
      { id: "super-admin-user", role: "super_admin" },
      RECEIPT_ID,
    );
  });

  it("allows super admins without an active school to download globally", async () => {
    getOptionalUser.mockResolvedValue({
      id: "super-admin-user",
      role: "super_admin",
    });
    getOptionalSchoolContext.mockResolvedValue(null);
    getAuthorizedReceiptGlobal.mockResolvedValue(receipt);

    const response = await requestReceipt();

    expect(response.status).toBe(200);
    expect(getAuthorizedReceipt).not.toHaveBeenCalled();
    expect(getAuthorizedReceiptGlobal).toHaveBeenCalledWith(
      { id: "super-admin-user", role: "super_admin" },
      RECEIPT_ID,
    );
  });
});
