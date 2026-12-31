import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const dbTransaction = vi.hoisted(() => vi.fn());
const requirePaymentRecorder = vi.hoisted(() => vi.fn());
const requireRefundRecorder = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { transaction: dbTransaction },
}));
vi.mock("@/lib/payments/access", () => ({
  requirePaymentRecorder,
  requireRefundRecorder,
  PAYMENTS_GUEST_READ_ONLY_MESSAGE:
    "Guest preview mode is read-only. Sign in as an Accounts user to record payments, refunds, or voids.",
}));
vi.mock("next/cache", () => ({
  revalidatePath,
}));

import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { PermissionDeniedError } from "@/lib/auth/permissions";
import {
  auditLogs,
  feePayments,
  invoices,
  studentFees,
} from "@/lib/db/schema";
import type { FeeReceiptSnapshot } from "@/lib/fees/types";
import {
  recordFeePaymentAction,
  recordFeeRefundAction,
  voidFeePaymentAction,
} from "@/lib/payments/actions";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const FEE_ID = "44444444-4444-4444-8444-444444444444";
const STUDENT_ID = "55555555-5555-4555-8555-555555555555";
const INVOICE_ID = "66666666-6666-4666-8666-666666666666";
const PAYMENT_ID = "77777777-7777-4777-8777-777777777777";
const CREATED_ID = "88888888-8888-4888-8888-888888888888";

const GUEST_MESSAGE =
  "Guest preview mode is read-only. Sign in as an Accounts user to record payments, refunds, or voids.";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  if (!condition) {
    return [];
  }

  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

type SelectRecord = {
  rows: unknown[];
  fromTable: string | null;
  joinTables: string[];
  joinConditions: unknown[];
  conditions: unknown[];
};
type WriteRecord = { table: unknown; values?: unknown };
type UpdateRecord = WriteRecord & { condition?: unknown };

function conditionParams(record: SelectRecord): unknown[] {
  return [...record.joinConditions, ...record.conditions].flatMap(
    (condition) => paramsOf(condition),
  );
}

function createTx(selectResults: unknown[][]) {
  const queue = [...selectResults];
  const selects: SelectRecord[] = [];
  const inserts: WriteRecord[] = [];
  const updates: UpdateRecord[] = [];

  const select = vi.fn(() => {
    const record: SelectRecord = {
      rows: queue.shift() ?? [],
      fromTable: null,
      joinTables: [],
      joinConditions: [],
      conditions: [],
    };
    selects.push(record);
    const resolved = Promise.resolve(record.rows);
    const chain: Record<string, unknown> = {};
    chain.from = vi.fn((table: Parameters<typeof getTableName>[0]) => {
      record.fromTable = getTableName(table);
      return chain;
    });
    const addJoin = vi.fn(
      (table: Parameters<typeof getTableName>[0], condition?: unknown) => {
        record.joinTables.push(getTableName(table));
        if (condition) {
          record.joinConditions.push(condition);
        }
        return chain;
      },
    );
    chain.innerJoin = addJoin;
    chain.leftJoin = addJoin;
    chain.where = vi.fn((condition?: unknown) => {
      if (condition) {
        record.conditions.push(condition);
      }
      return chain;
    });
    chain.orderBy = vi.fn(() => resolved);
    chain.limit = vi.fn(() => resolved);
    chain.then = resolved.then.bind(resolved);

    return chain;
  });

  const insert = vi.fn((table: unknown) => ({
    values: vi.fn((values: unknown) => {
      inserts.push({ table, values });
      const rows = Array.isArray(values)
        ? values.map((value) => ({
            id: CREATED_ID,
            ...(value as Record<string, unknown>),
          }))
        : [
            {
              id: CREATED_ID,
              ...(values as Record<string, unknown>),
            },
          ];

      return Object.assign(Promise.resolve(rows), {
        returning: vi.fn(async () => rows),
      });
    }),
  }));

  const update = vi.fn((table: unknown) => ({
    set: vi.fn((values: Record<string, unknown>) => ({
      where: vi.fn(async (condition?: unknown) => {
        updates.push({ table, values, condition });
      }),
    })),
  }));

  return {
    tx: { select, insert, update },
    selects,
    inserts,
    updates,
  };
}

function mockTransaction(transaction: ReturnType<typeof createTx>) {
  (dbTransaction as unknown as Mock).mockImplementationOnce(
    async (callback: (tx: unknown) => unknown) => callback(transaction.tx),
  );
}

function actor() {
  return {
    id: ACTOR_ID,
    role: "accounts",
    name: "Amina Accounts",
    username: "amina",
    email: "amina@example.com",
    schoolId: SCHOOL_ID,
    isGuest: false,
    scope: { schoolId: SCHOOL_ID, isSuperAdmin: false },
  };
}

function formData(values: Record<string, string>) {
  const data = new FormData();

  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }

  return data;
}

function paymentForm(overrides: Record<string, string> = {}) {
  return formData({
    studentFeeId: FEE_ID,
    amount: "400",
    method: "cash",
    paidAt: "2026-12-01T10:00:00.000Z",
    reference: "REF-1",
    notes: "Front desk",
    ...overrides,
  });
}

function refundForm(overrides: Record<string, string> = {}) {
  return formData({
    paymentId: PAYMENT_ID,
    amount: "150",
    method: "bank_transfer",
    paidAt: "2026-12-02T10:00:00.000Z",
    reference: "REF-2",
    notes: "Partial refund",
    ...overrides,
  });
}

function voidForm(overrides: Record<string, string> = {}) {
  return formData({
    paymentId: PAYMENT_ID,
    notes: "Duplicate entry",
    ...overrides,
  });
}

function schoolRecord() {
  return { id: SCHOOL_ID, name: "EduSync 23", code: "EDUSYNC23" };
}

function feeRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: FEE_ID,
    studentId: STUDENT_ID,
    amountDue: 1200,
    discount: 200,
    dueDate: "2026-10-10",
    status: "partial",
    studentName: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    className: "Grade 1",
    sectionName: "A",
    categoryName: "Monthly Fee",
    structureName: "Grade 1 Monthly Tuition",
    academicSessionName: "2026-2027",
    invoiceId: INVOICE_ID,
    invoiceNumber: "INV-2026-0001",
    ...overrides,
  };
}

function paymentRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: PAYMENT_ID,
    studentFeeId: FEE_ID,
    invoiceId: INVOICE_ID,
    transactionType: "payment",
    relatedPaymentId: null,
    receiptNumber: "RCPT-2026-ORIGINAL",
    amount: 500,
    method: "cash",
    paidAt: new Date("2026-11-01T10:00:00.000Z"),
    reference: "REF-ORIG",
    notes: null,
    ...overrides,
  };
}

function insertedValues(
  transaction: ReturnType<typeof createTx>,
  table: unknown,
) {
  return transaction.inserts.find((record) => record.table === table)?.values;
}

function updatedValues(
  transaction: ReturnType<typeof createTx>,
  table: unknown,
) {
  return transaction.updates.find((record) => record.table === table)?.values;
}

function expectSchoolScoping(transaction: ReturnType<typeof createTx>) {
  for (const select of transaction.selects) {
    expect(conditionParams(select)).toContain(SCHOOL_ID);
    expect(conditionParams(select)).not.toContain(OTHER_SCHOOL_ID);
  }

  for (const update of transaction.updates) {
    expect(paramsOf(update.condition)).toContain(SCHOOL_ID);
    expect(paramsOf(update.condition)).not.toContain(OTHER_SCHOOL_ID);
  }
}

function expectRevalidation() {
  expect(revalidatePath).toHaveBeenCalledWith("/payments");
  expect(revalidatePath).toHaveBeenCalledWith("/student-fees");
  expect(revalidatePath).toHaveBeenCalledWith("/fees");
  expect(revalidatePath).toHaveBeenCalledWith("/accounts");
  expect(revalidatePath).toHaveBeenCalledWith("/student");
  expect(revalidatePath).toHaveBeenCalledWith("/parent");
  expect(revalidatePath).toHaveBeenCalledWith("/receipts", "layout");
}

describe("payment ledger actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbTransaction.mockReset();
    requirePaymentRecorder.mockResolvedValue(actor());
    requireRefundRecorder.mockResolvedValue(actor());
  });

  it("blocks all writes in guest preview mode", async () => {
    requirePaymentRecorder.mockResolvedValue(null);
    requireRefundRecorder.mockResolvedValue(null);

    const payment = await recordFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      paymentForm(),
    );
    const refund = await recordFeeRefundAction(
      INITIAL_ACADEMIC_FORM_STATE,
      refundForm(),
    );
    const voidResult = await voidFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      voidForm(),
    );

    for (const result of [payment, refund, voidResult]) {
      expect(result.status).toBe("error");
      expect(result.message).toBe(GUEST_MESSAGE);
    }
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("propagates direct permission denial", async () => {
    requirePaymentRecorder.mockRejectedValueOnce(
      new PermissionDeniedError("finance.payment.record"),
    );

    await expect(
      recordFeePaymentAction(INITIAL_ACADEMIC_FORM_STATE, paymentForm()),
    ).rejects.toBeInstanceOf(PermissionDeniedError);
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("propagates direct permission denial for refund and void actions", async () => {
    requireRefundRecorder.mockRejectedValueOnce(
      new PermissionDeniedError("finance.refund.record"),
    );

    await expect(
      recordFeeRefundAction(INITIAL_ACADEMIC_FORM_STATE, refundForm()),
    ).rejects.toBeInstanceOf(PermissionDeniedError);

    requireRefundRecorder.mockRejectedValueOnce(
      new PermissionDeniedError("finance.refund.record"),
    );

    await expect(
      voidFeePaymentAction(INITIAL_ACADEMIC_FORM_STATE, voidForm()),
    ).rejects.toBeInstanceOf(PermissionDeniedError);
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("validates input before opening a transaction", async () => {
    const badAmount = await recordFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      paymentForm({ amount: "0" }),
    );
    const badMethod = await recordFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      paymentForm({ method: "cheque" }),
    );
    const badDate = await recordFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      paymentForm({ paidAt: "not-a-date" }),
    );
    const badRefund = await recordFeeRefundAction(
      INITIAL_ACADEMIC_FORM_STATE,
      refundForm({ amount: "-1" }),
    );
    const badVoid = await voidFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      voidForm({ notes: " " }),
    );

    for (const result of [
      badAmount,
      badMethod,
      badDate,
      badRefund,
      badVoid,
    ]) {
      expect(result.status).toBe("error");
    }
    expect(badAmount.fieldErrors?.amount).toBeDefined();
    expect(badMethod.fieldErrors?.method).toBeDefined();
    expect(badDate.fieldErrors?.paidAt).toBeDefined();
    expect(badRefund.fieldErrors?.amount).toBeDefined();
    expect(badVoid.fieldErrors?.notes).toBeDefined();
    expect(dbTransaction).not.toHaveBeenCalled();
  });

  it("records a school-scoped payment with receipt snapshot, invoice sync, and audit log", async () => {
    const transaction = createTx([
      [schoolRecord()],
      [feeRecord()],
      [
        { id: PAYMENT_ID, transactionType: "payment", amount: 200, relatedPaymentId: null },
        { id: "refund-1", transactionType: "refund", amount: 50, relatedPaymentId: PAYMENT_ID },
      ],
    ]);
    mockTransaction(transaction);

    const state = await recordFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      paymentForm(),
    );

    expect(state.status).toBe("success");
    expect(state.message).toMatch(/^Payment recorded\. Receipt RCPT-\d{4}-[A-F0-9]{12}\.$/);

    const ledgerValues = insertedValues(transaction, feePayments) as Record<
      string,
      unknown
    >;
    expect(ledgerValues).toMatchObject({
      schoolId: SCHOOL_ID,
      studentFeeId: FEE_ID,
      invoiceId: INVOICE_ID,
      transactionType: "payment",
      relatedPaymentId: null,
      amount: 400,
      method: "cash",
      reference: "REF-1",
      notes: "Front desk",
      recordedById: ACTOR_ID,
    });
    expect(ledgerValues.receiptNumber).toMatch(/^RCPT-\d{4}-[A-F0-9]{12}$/);

    const snapshot = ledgerValues.receiptSnapshot as FeeReceiptSnapshot;
    expect(snapshot).toMatchObject({
      receiptNumber: ledgerValues.receiptNumber,
      transactionType: "payment",
      schoolId: SCHOOL_ID,
      schoolName: "EduSync 23",
      schoolCode: "EDUSYNC23",
      studentId: STUDENT_ID,
      studentName: "Sara Khan",
      admissionNumber: "ADM-2026-0001",
      studentFeeId: FEE_ID,
      categoryName: "Monthly Fee",
      feeAmountDue: 1200,
      feeDiscount: 200,
      netDue: 1000,
      invoiceNumber: "INV-2026-0001",
      amount: 400,
      method: "cash",
      reference: "REF-1",
      notes: "Front desk",
      relatedPaymentId: null,
      relatedReceiptNumber: null,
      balanceAfter: 450,
      feeStatusAfter: "partial",
      invoiceStatusAfter: "partially_paid",
      recordedBy: {
        id: ACTOR_ID,
        name: "Amina Accounts",
        role: "accounts",
      },
    });

    expect(updatedValues(transaction, studentFees)).toMatchObject({
      status: "partial",
    });
    expect(updatedValues(transaction, invoices)).toMatchObject({
      amount: 1000,
      status: "partially_paid",
      paidAt: null,
    });

    const audit = insertedValues(transaction, auditLogs);
    expect(audit).toEqual(
      expect.objectContaining({
        schoolId: SCHOOL_ID,
        actorId: ACTOR_ID,
        action: "fee_payment.recorded",
        entityType: "fee_payment",
        entityId: CREATED_ID,
        metadata: expect.objectContaining({
          receiptNumber: ledgerValues.receiptNumber,
          studentFeeId: FEE_ID,
          studentId: STUDENT_ID,
          amount: 400,
          balanceBefore: 850,
          balanceAfter: 450,
          feeStatusAfter: "partial",
          invoiceStatusAfter: "partially_paid",
        }),
      }),
    );
    expectSchoolScoping(transaction);
    expectRevalidation();
  });

  it("marks a fee and invoice paid when the payment clears the remaining balance", async () => {
    const transaction = createTx([
      [schoolRecord()],
      [feeRecord({ status: "pending", discount: 0, amountDue: 400 })],
      [],
    ]);
    mockTransaction(transaction);

    const state = await recordFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      paymentForm({ amount: "400", paidAt: "" }),
    );

    expect(state.status).toBe("success");
    expect(updatedValues(transaction, studentFees)).toMatchObject({
      status: "paid",
    });
    expect(updatedValues(transaction, invoices)).toMatchObject({
      amount: 400,
      status: "paid",
    });
    expect(
      (updatedValues(transaction, invoices) as Record<string, unknown>).paidAt,
    ).toBeInstanceOf(Date);
  });

  it("rejects waived, fully paid, overpaid, and cross-school payment attempts", async () => {
    const waived = createTx([[schoolRecord()], [feeRecord({ status: "waived" })]]);
    mockTransaction(waived);
    const waivedState = await recordFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      paymentForm(),
    );
    expect(waivedState.status).toBe("error");
    expect(waivedState.message).toContain("waived");
    expect(waived.inserts).toHaveLength(0);

    const paid = createTx([
      [schoolRecord()],
      [feeRecord({ discount: 0, amountDue: 500 })],
      [{ id: PAYMENT_ID, transactionType: "payment", amount: 500, relatedPaymentId: null }],
    ]);
    mockTransaction(paid);
    const paidState = await recordFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      paymentForm({ amount: "100" }),
    );
    expect(paidState.status).toBe("error");
    expect(paidState.message).toContain("fully paid");

    const overpaid = createTx([[schoolRecord()], [feeRecord()], []]);
    mockTransaction(overpaid);
    const overpaidState = await recordFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      paymentForm({ amount: "1001" }),
    );
    expect(overpaidState.status).toBe("error");
    expect(overpaidState.fieldErrors?.amount).toContain("1000.00");
    expect(overpaid.inserts).toHaveLength(0);

    const missing = createTx([[schoolRecord()], []]);
    mockTransaction(missing);
    const missingState = await recordFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      paymentForm(),
    );
    expect(missingState.status).toBe("error");
    expect(missingState.fieldErrors?.studentFeeId).toBeDefined();
    expect(missing.inserts).toHaveLength(0);
  });

  it("records a partial refund as a new signed transaction with snapshot and audit log", async () => {
    const transaction = createTx([
      [schoolRecord()],
      [paymentRecord()],
      [feeRecord()],
      [
        paymentRecord(),
        {
          id: "refund-existing",
          transactionType: "refund",
          amount: 100,
          relatedPaymentId: PAYMENT_ID,
        },
      ],
    ]);
    mockTransaction(transaction);

    const state = await recordFeeRefundAction(
      INITIAL_ACADEMIC_FORM_STATE,
      refundForm(),
    );

    expect(state.status).toBe("success");
    expect(state.message).toMatch(/^Refund recorded\. Receipt RCPT-/);

    const ledgerValues = insertedValues(transaction, feePayments) as Record<
      string,
      unknown
    >;
    expect(ledgerValues).toMatchObject({
      schoolId: SCHOOL_ID,
      studentFeeId: FEE_ID,
      invoiceId: INVOICE_ID,
      transactionType: "refund",
      relatedPaymentId: PAYMENT_ID,
      amount: 150,
      method: "bank_transfer",
      reference: "REF-2",
      notes: "Partial refund",
      recordedById: ACTOR_ID,
    });
    expect(ledgerValues.receiptNumber).toMatch(/^RCPT-\d{4}-[A-F0-9]{12}$/);

    const snapshot = ledgerValues.receiptSnapshot as FeeReceiptSnapshot;
    expect(snapshot).toMatchObject({
      transactionType: "refund",
      amount: 150,
      relatedPaymentId: PAYMENT_ID,
      relatedReceiptNumber: "RCPT-2026-ORIGINAL",
      balanceAfter: 750,
      feeStatusAfter: "partial",
      invoiceStatusAfter: "partially_paid",
    });

    expect(updatedValues(transaction, studentFees)).toMatchObject({
      status: "partial",
    });
    expect(updatedValues(transaction, invoices)).toMatchObject({
      status: "partially_paid",
    });
    expect(insertedValues(transaction, auditLogs)).toEqual(
      expect.objectContaining({
        action: "fee_refund.recorded",
        entityType: "fee_payment",
        entityId: CREATED_ID,
        metadata: expect.objectContaining({
          relatedPaymentId: PAYMENT_ID,
          relatedReceiptNumber: "RCPT-2026-ORIGINAL",
          amount: 150,
          balanceBefore: 600,
          balanceAfter: 750,
        }),
      }),
    );
    expectSchoolScoping(transaction);
    expectRevalidation();
  });

  it("enforces refund caps and rejects non-payment or fully refunded transactions", async () => {
    const nonPayment = createTx([
      [schoolRecord()],
      [paymentRecord({ transactionType: "refund" })],
    ]);
    mockTransaction(nonPayment);
    const nonPaymentState = await recordFeeRefundAction(
      INITIAL_ACADEMIC_FORM_STATE,
      refundForm(),
    );
    expect(nonPaymentState.status).toBe("error");
    expect(nonPaymentState.fieldErrors?.paymentId).toBeDefined();

    const refunded = createTx([
      [schoolRecord()],
      [paymentRecord()],
      [feeRecord()],
      [
        paymentRecord(),
        {
          id: "refund-existing",
          transactionType: "refund",
          amount: 500,
          relatedPaymentId: PAYMENT_ID,
        },
      ],
    ]);
    mockTransaction(refunded);
    const refundedState = await recordFeeRefundAction(
      INITIAL_ACADEMIC_FORM_STATE,
      refundForm(),
    );
    expect(refundedState.status).toBe("error");
    expect(refundedState.message).toContain("already been fully refunded");

    const tooMuch = createTx([
      [schoolRecord()],
      [paymentRecord()],
      [feeRecord()],
      [
        paymentRecord(),
        {
          id: "refund-existing",
          transactionType: "refund",
          amount: 100,
          relatedPaymentId: PAYMENT_ID,
        },
      ],
    ]);
    mockTransaction(tooMuch);
    const tooMuchState = await recordFeeRefundAction(
      INITIAL_ACADEMIC_FORM_STATE,
      refundForm({ amount: "401" }),
    );
    expect(tooMuchState.status).toBe("error");
    expect(tooMuchState.fieldErrors?.amount).toContain("400.00");
    expect(tooMuch.inserts).toHaveLength(0);
  });

  it("voids an unreversed payment by appending an audited void transaction", async () => {
    const transaction = createTx([
      [schoolRecord()],
      [paymentRecord()],
      [feeRecord()],
      [paymentRecord()],
    ]);
    mockTransaction(transaction);

    const state = await voidFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      voidForm(),
    );

    expect(state.status).toBe("success");
    expect(state.message).toMatch(/^Payment voided\. Receipt RCPT-/);

    const ledgerValues = insertedValues(transaction, feePayments) as Record<
      string,
      unknown
    >;
    expect(ledgerValues).toMatchObject({
      schoolId: SCHOOL_ID,
      studentFeeId: FEE_ID,
      invoiceId: INVOICE_ID,
      transactionType: "void",
      relatedPaymentId: PAYMENT_ID,
      amount: 500,
      method: "cash",
      reference: "REF-ORIG",
      notes: "Duplicate entry",
      recordedById: ACTOR_ID,
    });

    const snapshot = ledgerValues.receiptSnapshot as FeeReceiptSnapshot;
    expect(snapshot).toMatchObject({
      transactionType: "void",
      amount: 500,
      relatedPaymentId: PAYMENT_ID,
      relatedReceiptNumber: "RCPT-2026-ORIGINAL",
      balanceAfter: 1000,
      feeStatusAfter: "pending",
      invoiceStatusAfter: "issued",
    });

    expect(updatedValues(transaction, studentFees)).toMatchObject({
      status: "pending",
    });
    expect(updatedValues(transaction, invoices)).toMatchObject({
      status: "issued",
      paidAt: null,
    });
    expect(insertedValues(transaction, auditLogs)).toEqual(
      expect.objectContaining({
        action: "fee_void.recorded",
        entityId: CREATED_ID,
        metadata: expect.objectContaining({
          relatedPaymentId: PAYMENT_ID,
          amount: 500,
          reason: "Duplicate entry",
          balanceBefore: 500,
          balanceAfter: 1000,
        }),
      }),
    );
    expectSchoolScoping(transaction);
    expectRevalidation();
  });

  it("rejects voiding payments with existing reversals or non-payment entries", async () => {
    const alreadyRefunded = createTx([
      [schoolRecord()],
      [paymentRecord()],
      [feeRecord()],
      [
        paymentRecord(),
        {
          id: "refund-existing",
          transactionType: "refund",
          amount: 50,
          relatedPaymentId: PAYMENT_ID,
        },
      ],
    ]);
    mockTransaction(alreadyRefunded);
    const alreadyRefundedState = await voidFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      voidForm(),
    );
    expect(alreadyRefundedState.status).toBe("error");
    expect(alreadyRefundedState.message).toContain("already has refund or void");
    expect(alreadyRefunded.inserts).toHaveLength(0);

    const nonPayment = createTx([
      [schoolRecord()],
      [paymentRecord({ transactionType: "refund" })],
    ]);
    mockTransaction(nonPayment);
    const nonPaymentState = await voidFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      voidForm(),
    );
    expect(nonPaymentState.status).toBe("error");
    expect(nonPaymentState.message).toContain("Only original payment");
  });

  it("returns friendly errors for unique receipt and single-void races", async () => {
    (dbTransaction as unknown as Mock).mockRejectedValueOnce({ code: "23505" });
    const paymentRace = await recordFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      paymentForm(),
    );
    expect(paymentRace.status).toBe("error");
    expect(paymentRace.message).toContain("receipt number was not unique");

    (dbTransaction as unknown as Mock).mockRejectedValueOnce({ code: "23505" });
    const refundRace = await recordFeeRefundAction(
      INITIAL_ACADEMIC_FORM_STATE,
      refundForm(),
    );
    expect(refundRace.status).toBe("error");
    expect(refundRace.message).toContain("receipt number was not unique");

    (dbTransaction as unknown as Mock).mockRejectedValueOnce({ code: "23505" });
    const voidRace = await voidFeePaymentAction(
      INITIAL_ACADEMIC_FORM_STATE,
      voidForm(),
    );
    expect(voidRace.status).toBe("error");
    expect(voidRace.message).toContain("matching transaction already exists");
  });
});
