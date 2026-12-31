"use client";

import Link from "next/link";
import {
  Ban,
  CircleDollarSign,
  ReceiptText,
  Undo2,
  Wallet,
} from "lucide-react";

import { AcademicFormDialog } from "@/components/academic/AcademicFormDialog";
import { FieldError } from "@/components/academic/FormHelpers";
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AcademicFormState } from "@/lib/academic/action-state";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import { PAYMENT_METHODS } from "@/lib/fees/constants";
import { formatFeeAmount } from "@/lib/fees/display";
import type {
  FeeLedgerRow,
  StudentFeeRow,
} from "@/lib/fees/types";
import {
  recordFeePaymentAction,
  recordFeeRefundAction,
  voidFeePaymentAction,
} from "@/lib/payments/actions";
import {
  formatPaymentTransactionType,
  formatSignedTransactionAmount,
  getPaymentTransactionBadgeVariant,
} from "@/lib/payments/display";
import { getSignedLedgerAmount } from "@/lib/payments/ledger";
import {
  PAYMENT_METHOD_LABELS,
  formatPaymentMethod,
} from "@/lib/portal/display";
import { formatSchoolDateTime } from "@/lib/schools/display";

function MethodOptions() {
  return (
    <>
      {PAYMENT_METHODS.map((method) => (
        <option key={method} value={method}>
          {PAYMENT_METHOD_LABELS[method]}
        </option>
      ))}
    </>
  );
}

function RecordPaymentFields({
  state,
  pending,
  payableFees,
}: {
  state: AcademicFormState;
  pending: boolean;
  payableFees: StudentFeeRow[];
}) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="record-payment-fee">Student fee</Label>
        <select
          id="record-payment-fee"
          name="studentFeeId"
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.studentFeeId ? true : undefined}
          className={CONTROL_CLASS_NAME}
        >
          {payableFees.length === 0 ? (
            <option value="">No student fees with an outstanding balance</option>
          ) : null}
          {payableFees.map((fee) => (
            <option key={fee.id} value={fee.id}>
              {fee.studentName} · {fee.categoryName} · {fee.structureName} ·
              Balance {formatFeeAmount(fee.balance)}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.studentFeeId} />
        <p className="text-xs text-muted-foreground">
          Only student fees with an outstanding balance can accept a new
          payment.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="record-payment-amount">Amount</Label>
          <Input
            id="record-payment-amount"
            name="amount"
            type="number"
            min={0.01}
            step="0.01"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.amount ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.amount} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="record-payment-method">Payment method</Label>
          <select
            id="record-payment-method"
            name="method"
            defaultValue="cash"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.method ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            <MethodOptions />
          </select>
          <FieldError message={state.fieldErrors?.method} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="record-payment-paid-at">
            Paid at (optional)
          </Label>
          <Input
            id="record-payment-paid-at"
            name="paidAt"
            type="datetime-local"
            disabled={pending}
            aria-invalid={state.fieldErrors?.paidAt ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.paidAt} />
          <p className="text-xs text-muted-foreground">
            Leave blank to record the payment at the current time.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="record-payment-reference">
            Reference (optional)
          </Label>
          <Input
            id="record-payment-reference"
            name="reference"
            maxLength={120}
            disabled={pending}
            aria-invalid={state.fieldErrors?.reference ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.reference} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="record-payment-notes">Notes (optional)</Label>
        <Textarea
          id="record-payment-notes"
          name="notes"
          maxLength={500}
          disabled={pending}
          aria-invalid={state.fieldErrors?.notes ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.notes} />
      </div>
    </>
  );
}

function RefundFields({
  state,
  pending,
  transaction,
}: {
  state: AcademicFormState;
  pending: boolean;
  transaction: FeeLedgerRow;
}) {
  const prefix = `refund-${transaction.id}`;

  return (
    <>
      <input type="hidden" name="paymentId" value={transaction.id} />

      <div className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
        <p className="font-medium">
          {transaction.studentName} · {transaction.categoryName}
        </p>
        <p className="text-xs text-muted-foreground">
          Receipt {transaction.receiptNumber} · Paid{" "}
          {formatFeeAmount(transaction.amount)} · Refundable{" "}
          {formatFeeAmount(transaction.reversibleAmount)}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-amount`}>Refund amount</Label>
          <Input
            id={`${prefix}-amount`}
            name="amount"
            type="number"
            min={0.01}
            max={transaction.reversibleAmount}
            step="0.01"
            defaultValue={transaction.reversibleAmount}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.amount ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.amount} />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${prefix}-method`}>Refund method</Label>
          <select
            id={`${prefix}-method`}
            name="method"
            defaultValue={transaction.method}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.method ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            <MethodOptions />
          </select>
          <FieldError message={state.fieldErrors?.method} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-paid-at`}>Refunded at (optional)</Label>
          <Input
            id={`${prefix}-paid-at`}
            name="paidAt"
            type="datetime-local"
            disabled={pending}
            aria-invalid={state.fieldErrors?.paidAt ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.paidAt} />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${prefix}-reference`}>Reference (optional)</Label>
          <Input
            id={`${prefix}-reference`}
            name="reference"
            maxLength={120}
            disabled={pending}
            aria-invalid={state.fieldErrors?.reference ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.reference} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-notes`}>Notes (optional)</Label>
        <Textarea
          id={`${prefix}-notes`}
          name="notes"
          maxLength={500}
          disabled={pending}
          aria-invalid={state.fieldErrors?.notes ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.notes} />
      </div>
    </>
  );
}

function VoidFields({
  state,
  pending,
  transaction,
}: {
  state: AcademicFormState;
  pending: boolean;
  transaction: FeeLedgerRow;
}) {
  const prefix = `void-${transaction.id}`;

  return (
    <>
      <input type="hidden" name="paymentId" value={transaction.id} />

      <div className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
        <p className="font-medium">
          {transaction.studentName} · {transaction.categoryName}
        </p>
        <p className="text-xs text-muted-foreground">
          Receipt {transaction.receiptNumber} · Amount{" "}
          {formatFeeAmount(transaction.amount)}
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-reason`}>Void reason</Label>
        <Textarea
          id={`${prefix}-reason`}
          name="notes"
          required
          maxLength={500}
          disabled={pending}
          aria-invalid={state.fieldErrors?.notes ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.notes} />
        <p className="text-xs text-muted-foreground">
          Voiding appends a new audited reversing transaction. The original
          payment entry remains in the ledger unchanged.
        </p>
      </div>
    </>
  );
}

export function PaymentsManager({
  fees,
  transactions,
  canRecordPayments,
  canRecordRefunds,
}: {
  fees: StudentFeeRow[];
  transactions: FeeLedgerRow[];
  canRecordPayments: boolean;
  canRecordRefunds: boolean;
}) {
  const payableFees = fees.filter(
    (fee) => fee.balance > 0 && fee.status !== "waived" && fee.netDue > 0,
  );
  const netCollected = Math.max(
    0,
    transactions.reduce(
      (total, transaction) => total + getSignedLedgerAmount(transaction),
      0,
    ),
  );
  const reversalTotal = transactions.reduce(
    (total, transaction) =>
      total +
      (transaction.transactionType === "refund" ||
      transaction.transactionType === "void"
        ? transaction.amount
        : 0),
    0,
  );
  const outstandingTotal = fees.reduce(
    (total, fee) => total + fee.balance,
    0,
  );

  const columns: Array<DataTableColumn<FeeLedgerRow>> = [
    {
      id: "receipt",
      header: "Receipt",
      cell: (row) => (
        <div>
          <Link
            href={`/receipts/${row.id}`}
            className="font-mono text-xs font-medium underline-offset-4 hover:underline"
            aria-label={`View receipt ${row.receiptNumber}`}
          >
            {row.receiptNumber}
          </Link>
          {row.relatedReceiptNumber ? (
            <p className="text-xs text-muted-foreground">
              Reverses {row.relatedReceiptNumber}
            </p>
          ) : null}
          {row.recordedByName ? (
            <p className="text-[11px] text-muted-foreground">
              By {row.recordedByName}
            </p>
          ) : null}
        </div>
      ),
      sortValue: (row) => row.receiptNumber,
    },
    {
      id: "type",
      header: "Type",
      cell: (row) => (
        <Badge variant={getPaymentTransactionBadgeVariant(row.transactionType)}>
          {formatPaymentTransactionType(row.transactionType)}
        </Badge>
      ),
      sortValue: (row) => row.transactionType,
    },
    {
      id: "student",
      header: "Student",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.studentName}</p>
          <p className="text-xs text-muted-foreground">
            {row.admissionNumber}
            {row.className ? ` · ${row.className}` : ""}
            {row.sectionName ? ` · Section ${row.sectionName}` : ""}
          </p>
        </div>
      ),
      sortValue: (row) => row.studentName,
    },
    {
      id: "fee",
      header: "Fee",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.categoryName}</p>
          <p className="text-xs text-muted-foreground">
            {row.structureName} · {row.academicSessionName}
          </p>
          {row.invoiceNumber ? (
            <p className="font-mono text-[11px] text-muted-foreground">
              {row.invoiceNumber}
            </p>
          ) : null}
        </div>
      ),
      sortValue: (row) => `${row.categoryName} ${row.structureName}`,
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "amount",
      header: "Amount",
      align: "right",
      cell: (row) => (
        <span
          className={
            row.transactionType === "payment"
              ? "tabular-nums font-medium"
              : "tabular-nums font-medium text-destructive"
          }
        >
          {formatSignedTransactionAmount(row.amount, row.transactionType)}
        </span>
      ),
      sortValue: (row) => getSignedLedgerAmount(row),
    },
    {
      id: "method",
      header: "Method",
      cell: (row) => formatPaymentMethod(row.method),
      sortValue: (row) => row.method,
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "paidAt",
      header: "Recorded at",
      cell: (row) => formatSchoolDateTime(row.paidAt),
      sortValue: (row) => row.paidAt,
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
  ];

  if (canRecordRefunds) {
    columns.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) => {
        if (row.transactionType !== "payment" || row.reversibleAmount <= 0) {
          return (
            <span className="text-xs text-muted-foreground">No actions</span>
          );
        }

        return (
          <div className="flex items-center justify-end gap-1.5">
            <AcademicFormDialog
              trigger={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Refund payment ${row.receiptNumber}`}
                >
                  <Undo2 aria-hidden="true" />
                </Button>
              }
              title="Record refund"
              description="Append an audited refund transaction against this payment. The original payment is never edited."
              submitLabel="Record refund"
              action={recordFeeRefundAction}
            >
              {(state, pending) => (
                <RefundFields
                  state={state}
                  pending={pending}
                  transaction={row}
                />
              )}
            </AcademicFormDialog>

            <AcademicFormDialog
              trigger={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:text-destructive"
                  aria-label={`Void payment ${row.receiptNumber}`}
                >
                  <Ban aria-hidden="true" />
                </Button>
              }
              title="Void payment"
              description="Append an audited void transaction that reverses this payment. The original payment is never deleted."
              submitLabel="Void payment"
              action={voidFeePaymentAction}
            >
              {(state, pending) => (
                <VoidFields
                  state={state}
                  pending={pending}
                  transaction={row}
                />
              )}
            </AcademicFormDialog>
          </div>
        );
      },
    });
  }

  const filters: Array<DataTableFilter<FeeLedgerRow>> = [
    {
      key: "type",
      label: "Transaction type",
      allLabel: "All transaction types",
      options: [
        { label: "Payment", value: "payment" },
        { label: "Refund", value: "refund" },
        { label: "Void", value: "void" },
      ],
      getValue: (row) => row.transactionType,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="bg-white" size="sm">
          <CardHeader>
            <CardDescription>Net collected</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatFeeAmount(netCollected)}
            </CardTitle>
            <CircleDollarSign
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Payments less refunds and voids
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white" size="sm">
          <CardHeader>
            <CardDescription>Ledger entries</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {transactions.length}
            </CardTitle>
            <ReceiptText
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Immutable payment, refund, and void records
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white" size="sm">
          <CardHeader>
            <CardDescription>Refunds & voids</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatFeeAmount(reversalTotal)}
            </CardTitle>
            <Undo2
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Audited reversing transactions
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white" size="sm">
          <CardHeader>
            <CardDescription>Outstanding dues</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatFeeAmount(outstandingTotal)}
            </CardTitle>
            <Wallet
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Remaining student fee balances
            </p>
          </CardContent>
        </Card>
      </div>

      <DataTable
        caption="Immutable school payment ledger"
        columns={columns}
        data={transactions}
        filters={filters}
        getRowId={(row) => row.id}
        getSearchValue={(row) =>
          [
            row.receiptNumber,
            row.relatedReceiptNumber ?? "",
            row.studentName,
            row.admissionNumber,
            row.className ?? "",
            row.sectionName ?? "",
            row.categoryName,
            row.structureName,
            row.academicSessionName,
            row.invoiceNumber ?? "",
            row.method,
            row.reference ?? "",
            row.notes ?? "",
            row.recordedByName ?? "",
            formatPaymentTransactionType(row.transactionType),
          ].join(" ")
        }
        searchLabel="Search payment ledger"
        searchPlaceholder="Search receipts, students, fees, or references..."
        toolbarActions={
          canRecordPayments ? (
            <AcademicFormDialog
              trigger={
                <Button
                  type="button"
                  size="sm"
                  disabled={payableFees.length === 0}
                  title={
                    payableFees.length === 0
                      ? "No student fees currently have an outstanding balance"
                      : undefined
                  }
                >
                  <CircleDollarSign aria-hidden="true" />
                  Record payment
                </Button>
              }
              title="Record payment"
              description="Append an immutable payment transaction and generate a unique receipt number and snapshot."
              submitLabel="Record payment"
              action={recordFeePaymentAction}
            >
              {(state, pending) => (
                <RecordPaymentFields
                  state={state}
                  pending={pending}
                  payableFees={payableFees}
                />
              )}
            </AcademicFormDialog>
          ) : null
        }
        emptyState={
          <EmptyState
            icon={<ReceiptText aria-hidden="true" />}
            title="No payment transactions yet"
            description="Record a payment against an outstanding student fee to start the immutable ledger."
          />
        }
      />

      <p className="text-xs text-muted-foreground">
        Ledger entries cannot be edited or deleted. Refunds and voids append new
        audited transactions, and every transaction stores an immutable receipt
        snapshot.
      </p>
    </div>
  );
}
