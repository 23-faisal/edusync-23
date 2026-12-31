import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, ReceiptText } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatPaymentTransactionType,
  getPaymentTransactionBadgeVariant,
} from "@/lib/payments/display";
import {
  formatFeeStatus,
  formatPaymentMethod,
  formatPortalAmount,
} from "@/lib/portal/display";
import {
  getAuthorizedReceipt,
  getAuthorizedReceiptGlobal,
} from "@/lib/portal/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";
import { formatSchoolDateTime } from "@/lib/schools/display";

export const metadata: Metadata = {
  title: "Receipt | EduSync 23",
  description: "View a fee payment receipt record.",
};

function getBackHref(role: string, studentId: string) {
  if (role === "parent") {
    return `/parent/children/${studentId}`;
  }

  if (role === "student") {
    return "/student";
  }

  return "/lists/students";
}

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user, schoolId, school } = await requireSchoolPermissionContext(
    "finance.receipt.download",
  );
  const { id } = await params;
  let receipt = await getAuthorizedReceipt(
    schoolId,
    { id: user.id, role: user.role },
    id,
  );

  if (!receipt && user.role === "super_admin") {
    receipt = await getAuthorizedReceiptGlobal(
      { id: user.id, role: user.role },
      id,
    );
  }

  if (!receipt) {
    notFound();
  }

  const schoolName = receipt.schoolName || school.name;
  const schoolCode = receipt.schoolCode || school.code;

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Payment receipt"
        title={`Receipt ${receipt.receiptNumber}`}
        description={`Official fee payment record for ${schoolName} (${schoolCode}).`}
        actions={
          <>
            <Button asChild size="sm">
              <a href={`/receipts/${receipt.id}/download`}>
                <Download aria-hidden="true" />
                Download PDF
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={getBackHref(user.role, receipt.studentId)}>
                <ArrowLeft aria-hidden="true" />
                Back
              </Link>
            </Button>
          </>
        }
      />

      <Card className="max-w-3xl bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ReceiptText className="size-4" aria-hidden="true" />
            Receipt details
          </CardTitle>
          <CardDescription>
            This receipt is linked to the school&apos;s payment ledger and is
            visible only to authorized users.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Receipt number
              </dt>
              <dd className="mt-1 font-mono">{receipt.receiptNumber}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Transaction type
              </dt>
              <dd className="mt-1">
                <Badge
                  variant={getPaymentTransactionBadgeVariant(
                    receipt.transactionType,
                  )}
                >
                  {formatPaymentTransactionType(receipt.transactionType)}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Invoice number
              </dt>
              <dd className="mt-1 font-mono">{receipt.invoiceNumber ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Student
              </dt>
              <dd className="mt-1 font-medium">{receipt.studentName}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Admission number
              </dt>
              <dd className="mt-1">
                <Badge variant="outline">{receipt.admissionNumber}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Class and section
              </dt>
              <dd className="mt-1">
                {receipt.className ?? "Unassigned"}
                {receipt.sectionName ? ` · Section ${receipt.sectionName}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Academic session
              </dt>
              <dd className="mt-1">{receipt.academicSessionName}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Fee category
              </dt>
              <dd className="mt-1">{receipt.categoryName}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Fee structure
              </dt>
              <dd className="mt-1">{receipt.structureName}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {receipt.transactionType === "payment"
                  ? "Amount paid"
                  : receipt.transactionType === "refund"
                    ? "Amount refunded"
                    : "Amount voided"}
              </dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">
                {formatPortalAmount(receipt.amount)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Payment method
              </dt>
              <dd className="mt-1">
                {formatPaymentMethod(receipt.method)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Paid at
              </dt>
              <dd className="mt-1">{formatSchoolDateTime(receipt.paidAt)}</dd>
            </div>
            {receipt.relatedReceiptNumber ? (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Original receipt
                </dt>
                <dd className="mt-1 font-mono">
                  {receipt.relatedReceiptNumber}
                </dd>
              </div>
            ) : null}
            {receipt.netDue !== null ? (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Net fee due at transaction
                </dt>
                <dd className="mt-1 tabular-nums">
                  {formatPortalAmount(receipt.netDue)}
                </dd>
              </div>
            ) : null}
            {receipt.balanceAfter !== null ? (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Balance after transaction
                </dt>
                <dd className="mt-1 tabular-nums">
                  {formatPortalAmount(receipt.balanceAfter)}
                </dd>
              </div>
            ) : null}
            {receipt.feeStatusAfter ? (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Fee status after transaction
                </dt>
                <dd className="mt-1">
                  {formatFeeStatus(receipt.feeStatusAfter)}
                </dd>
              </div>
            ) : null}
            {receipt.recordedByName ? (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Recorded by
                </dt>
                <dd className="mt-1">{receipt.recordedByName}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Reference
              </dt>
              <dd className="mt-1">{receipt.reference ?? "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Notes
              </dt>
              <dd className="mt-1 whitespace-pre-line">
                {receipt.notes ?? "—"}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
