import type { Metadata } from "next";
import Link from "next/link";
import {
  BarChart3,
  Download,
  Filter,
  ReceiptText,
  RotateCcw,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatAcademicDate } from "@/lib/academic/display";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import { isoDateSchema } from "@/lib/academic/validation";
import { formatFeeAmount } from "@/lib/fees/display";
import {
  formatFeeStatus,
  formatPaymentMethod,
  getFeeStatusBadgeVariant,
} from "@/lib/portal/display";
import {
  formatPaymentTransactionType,
  formatSignedTransactionAmount,
  getPaymentTransactionBadgeVariant,
} from "@/lib/payments/display";
import {
  canManageFinance,
  FINANCE_REPORTS_GUEST_READ_ONLY_MESSAGE,
  FINANCE_REPORTS_READ_ONLY_NOTICE,
} from "@/lib/reports/access";
import {
  getFinanceReportExportHref,
  getFinanceReportHref,
  getFinanceReportStudentHref,
} from "@/lib/reports/links";
import { getFinanceReport } from "@/lib/reports/queries";
import { formatSchoolDateTime } from "@/lib/schools/display";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Finance Reports | EduSync 23",
  description:
    "School-scoped fee collection dashboards, outstanding dues, student statements, and CSV exports.",
};

type FinanceReportsPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

function getSearchParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0]?.trim() ?? "";
  }

  return value?.trim() ?? "";
}

function validDateValue(value: string): string {
  return isoDateSchema.safeParse(value).success ? value : "";
}

function getClassLabel(
  className: string | null,
  sectionName: string | null,
): string {
  if (!className && !sectionName) {
    return "—";
  }

  return `${className ?? "Unassigned"}${
    sectionName ? ` · Section ${sectionName}` : ""
  }`;
}

function SummaryCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
}) {
  return (
    <Card className="bg-white" size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardAction>
          <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
        </CardAction>
        <CardTitle className="text-2xl tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}

export default async function FinanceReportsPage({
  searchParams,
}: FinanceReportsPageProps) {
  const { user, school, schoolId, isGuest } =
    await requireSchoolPermissionContext("finance.reports.view");
  const params = await searchParams;
  const fromDate = validDateValue(getSearchParam(params.from));
  const toDate = validDateValue(getSearchParam(params.to));
  const studentId = getSearchParam(params.studentId);
  const report = await getFinanceReport(schoolId, {
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    studentId: studentId || undefined,
  });
  const canManage = canManageFinance(user);
  const filterState = {
    fromDate: report.fromDate ?? undefined,
    toDate: report.toDate ?? undefined,
  };
  const periodLabel =
    report.fromDate || report.toDate
      ? `${report.fromDate ? formatAcademicDate(report.fromDate) : "Beginning"} – ${
          report.toDate ? formatAcademicDate(report.toDate) : "Today"
        }`
      : "All recorded transactions";
  const statementExportHref = report.statement
    ? getFinanceReportExportHref("student-statement", {
        ...filterState,
        studentId: report.statement.studentId,
      })
    : null;

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow={`${school.name} (${school.code})`}
        title="Finance reports & dashboards"
        description="Review school-scoped collections by category and date, outstanding dues, and student statements. All amounts are based on the immutable fee ledger and assigned student dues for the active school."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/payments">
                <ReceiptText aria-hidden="true" />
                Payments &amp; ledger
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/student-fees">
                <Wallet aria-hidden="true" />
                Student fees
              </Link>
            </Button>
          </>
        }
      />

      {!canManage ? (
        <ReadOnlyNotice
          message={
            isGuest
              ? FINANCE_REPORTS_GUEST_READ_ONLY_MESSAGE
              : FINANCE_REPORTS_READ_ONLY_NOTICE
          }
        />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          label="Net fees billed"
          value={formatFeeAmount(report.summary.totalNetDue)}
          detail={`Collection rate ${report.summary.collectionRate}%`}
          icon={Wallet}
        />
        <SummaryCard
          label="Net collected (all time)"
          value={formatFeeAmount(report.summary.totalPaid)}
          detail="Payments less refunds and voids"
          icon={ReceiptText}
        />
        <SummaryCard
          label="Outstanding dues"
          value={formatFeeAmount(report.summary.totalOutstanding)}
          detail={`${report.outstandingDues.length} fee ${
            report.outstandingDues.length === 1 ? "item" : "items"
          } with a balance`}
          icon={BarChart3}
        />
        <SummaryCard
          label="Overdue dues"
          value={formatFeeAmount(report.summary.totalOverdue)}
          detail={`${report.summary.overdueFeeCount} overdue ${
            report.summary.overdueFeeCount === 1 ? "item" : "items"
          } as of ${formatAcademicDate(report.asOfDate)}`}
          icon={Filter}
        />
        <SummaryCard
          label="Period net collected"
          value={formatFeeAmount(report.summary.periodNetCollected)}
          detail={`${formatFeeAmount(report.summary.periodGrossPayments)} payments · ${formatFeeAmount(report.summary.periodReversals)} reversals`}
          icon={ReceiptText}
        />
        <SummaryCard
          label="Period transactions"
          value={String(report.summary.periodTransactionCount)}
          detail={periodLabel}
          icon={BarChart3}
        />
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Filter className="size-4" aria-hidden="true" />
            Report filters
          </CardTitle>
          <CardDescription>
            Filter collections by transaction date. Outstanding dues and student
            statements reflect all assigned dues and the full ledger for the
            active school.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form method="get" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="finance-report-from">From date</Label>
              <Input
                id="finance-report-from"
                name="from"
                type="date"
                defaultValue={report.fromDate ?? ""}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="finance-report-to">To date</Label>
              <Input
                id="finance-report-to"
                name="to"
                type="date"
                defaultValue={report.toDate ?? ""}
              />
            </div>
            <div className="flex items-end gap-2 sm:col-span-2">
              <Button type="submit">Apply filters</Button>
              <Button asChild variant="outline">
                <Link href={getFinanceReportHref()}>
                  <RotateCcw aria-hidden="true" />
                  Reset
                </Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="size-4" aria-hidden="true" />
              Collections by category
            </CardTitle>
            <CardDescription>
              {periodLabel} · payments, refunds, and voids by fee category.
            </CardDescription>
            <CardAction>
              <Button asChild variant="outline" size="sm">
                <a
                  href={getFinanceReportExportHref(
                    "collections-category",
                    filterState,
                  )}
                >
                  <Download aria-hidden="true" />
                  Export CSV
                </a>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {report.collectionsByCategory.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Payments</TableHead>
                      <TableHead className="text-right">Reversals</TableHead>
                      <TableHead className="text-right">Net collected</TableHead>
                      <TableHead className="text-right">Transactions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.collectionsByCategory.map((row) => (
                      <TableRow key={row.categoryName}>
                        <TableCell className="font-medium">
                          {row.categoryName}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatFeeAmount(row.grossPayments)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatFeeAmount(row.reversals)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-medium">
                          {formatFeeAmount(row.netCollected)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.transactionCount}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState
                icon={<BarChart3 aria-hidden="true" />}
                title="No collections in this period"
                description="Recorded payments, refunds, and voids matching the selected date range will appear here."
              />
            )}
          </CardContent>
        </Card>

        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="size-4" aria-hidden="true" />
              Collections by date
            </CardTitle>
            <CardDescription>
              {periodLabel} · daily net collections from the immutable ledger.
            </CardDescription>
            <CardAction>
              <Button asChild variant="outline" size="sm">
                <a
                  href={getFinanceReportExportHref(
                    "collections-daily",
                    filterState,
                  )}
                >
                  <Download aria-hidden="true" />
                  Export CSV
                </a>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {report.collectionsByDate.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Payments</TableHead>
                      <TableHead className="text-right">Reversals</TableHead>
                      <TableHead className="text-right">Net collected</TableHead>
                      <TableHead className="text-right">Transactions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.collectionsByDate.map((row) => (
                      <TableRow key={row.date}>
                        <TableCell className="font-medium">
                          {formatAcademicDate(row.date)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatFeeAmount(row.grossPayments)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatFeeAmount(row.reversals)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-medium">
                          {formatFeeAmount(row.netCollected)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.transactionCount}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState
                icon={<BarChart3 aria-hidden="true" />}
                title="No daily collections in this period"
                description="Daily ledger totals will appear when transactions match the selected date range."
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="size-4" aria-hidden="true" />
            Outstanding dues
          </CardTitle>
          <CardDescription>
            Student fee items with an unpaid balance in the active school.
            Overdue items have a due date earlier than {formatAcademicDate(report.asOfDate)}.
          </CardDescription>
          <CardAction>
            <Button asChild variant="outline" size="sm">
              <a
                href={getFinanceReportExportHref(
                  "outstanding-dues",
                  filterState,
                )}
              >
                <Download aria-hidden="true" />
                Export CSV
              </a>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {report.outstandingDues.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Fee</TableHead>
                    <TableHead>Due date</TableHead>
                    <TableHead className="text-right">Net due</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>
                      <span className="sr-only">Statement</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.outstandingDues.map((row) => (
                    <TableRow key={row.studentFeeId}>
                      <TableCell>
                        <p className="font-medium">{row.studentName}</p>
                        <p className="text-xs text-muted-foreground">
                          {row.admissionNumber}
                        </p>
                      </TableCell>
                      <TableCell>
                        {getClassLabel(row.className, row.sectionName)}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">{row.categoryName}</p>
                        <p className="text-xs text-muted-foreground">
                          {row.structureName} · {row.academicSessionName}
                        </p>
                      </TableCell>
                      <TableCell>
                        {formatAcademicDate(row.dueDate)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatFeeAmount(row.netDue)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatFeeAmount(row.paidAmount)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        {formatFeeAmount(row.balance)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          <Badge
                            variant={getFeeStatusBadgeVariant(row.status)}
                          >
                            {formatFeeStatus(row.status)}
                          </Badge>
                          {row.isOverdue ? (
                            <Badge variant="destructive">Overdue</Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="outline" size="sm">
                          <Link
                            href={getFinanceReportStudentHref(
                              row.studentId,
                              filterState,
                            )}
                          >
                            Statement
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <EmptyState
              icon={<Wallet aria-hidden="true" />}
              title="No outstanding dues"
              description="All student fee items in this school are settled or waived."
            />
          )}
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ReceiptText className="size-4" aria-hidden="true" />
            Student statements
          </CardTitle>
          <CardDescription>
            Select a student to view their full fee breakdown, ledger
            transactions, and downloadable statement. Only students with fee
            records in the active school are listed.
          </CardDescription>
          {statementExportHref ? (
            <CardAction>
              <Button asChild variant="outline" size="sm">
                <a href={statementExportHref}>
                  <Download aria-hidden="true" />
                  Export statement CSV
                </a>
              </Button>
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-5">
          <form
            method="get"
            className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:flex-row sm:items-end"
          >
            {report.fromDate ? (
              <input type="hidden" name="from" value={report.fromDate} />
            ) : null}
            {report.toDate ? (
              <input type="hidden" name="to" value={report.toDate} />
            ) : null}
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="finance-report-student">
                Student statement
              </Label>
              <select
                id="finance-report-student"
                name="studentId"
                defaultValue={report.selectedStudentId ?? ""}
                className={CONTROL_CLASS_NAME}
              >
                <option value="">All students with fee records</option>
                {report.studentSummaries.map((student) => (
                  <option key={student.studentId} value={student.studentId}>
                    {student.studentName} · {student.admissionNumber}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <Button type="submit" variant="outline">
                Open statement
              </Button>
              {report.selectedStudentId ? (
                <Button asChild variant="ghost">
                  <Link href={getFinanceReportHref(filterState)}>
                    Clear selection
                  </Link>
                </Button>
              ) : null}
            </div>
          </form>

          {report.statement ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <div>
                  <h3 className="text-base font-semibold">
                    {report.statement.studentName}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {report.statement.admissionNumber} ·{" "}
                    {getClassLabel(
                      report.statement.className,
                      report.statement.sectionName,
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-4 text-sm">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Net due
                    </p>
                    <p className="font-semibold tabular-nums">
                      {formatFeeAmount(report.statement.netDue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Paid
                    </p>
                    <p className="font-semibold tabular-nums">
                      {formatFeeAmount(report.statement.paidAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Balance
                    </p>
                    <p className="font-semibold tabular-nums">
                      {formatFeeAmount(report.statement.balance)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold">Fee breakdown</h4>
                {report.statement.fees.length > 0 ? (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Category</TableHead>
                          <TableHead>Structure</TableHead>
                          <TableHead>Session</TableHead>
                          <TableHead>Due date</TableHead>
                          <TableHead className="text-right">Net due</TableHead>
                          <TableHead className="text-right">Paid</TableHead>
                          <TableHead className="text-right">Balance</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {report.statement.fees.map((fee) => (
                          <TableRow key={fee.id}>
                            <TableCell className="font-medium">
                              {fee.categoryName}
                            </TableCell>
                            <TableCell>
                              <p>{fee.structureName}</p>
                              {fee.invoiceNumber ? (
                                <p className="text-xs text-muted-foreground">
                                  Invoice {fee.invoiceNumber}
                                </p>
                              ) : null}
                            </TableCell>
                            <TableCell>{fee.academicSessionName}</TableCell>
                            <TableCell>
                              {formatAcademicDate(fee.dueDate)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatFeeAmount(fee.netDue)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatFeeAmount(fee.paidAmount)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums font-medium">
                              {formatFeeAmount(fee.balance)}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={getFeeStatusBadgeVariant(fee.status)}
                              >
                                {formatFeeStatus(fee.status)}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No fee items are assigned to this student.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold">Ledger transactions</h4>
                {report.statement.transactions.length > 0 ? (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Paid at</TableHead>
                          <TableHead>Receipt</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Fee</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                          <TableHead>Method</TableHead>
                          <TableHead>
                            <span className="sr-only">Receipt</span>
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {report.statement.transactions.map((transaction) => (
                          <TableRow key={transaction.id}>
                            <TableCell>
                              {formatSchoolDateTime(transaction.paidAt)}
                            </TableCell>
                            <TableCell>
                              <p className="font-mono text-xs">
                                {transaction.receiptNumber}
                              </p>
                              {transaction.relatedReceiptNumber ? (
                                <p className="text-xs text-muted-foreground">
                                  Reverses {transaction.relatedReceiptNumber}
                                </p>
                              ) : null}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={getPaymentTransactionBadgeVariant(
                                  transaction.transactionType,
                                )}
                              >
                                {formatPaymentTransactionType(
                                  transaction.transactionType,
                                )}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <p>{transaction.categoryName}</p>
                              <p className="text-xs text-muted-foreground">
                                {transaction.structureName}
                              </p>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatSignedTransactionAmount(
                                transaction.amount,
                                transaction.transactionType,
                              )}
                            </TableCell>
                            <TableCell>
                              {formatPaymentMethod(transaction.method)}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button asChild variant="outline" size="sm">
                                <Link href={`/receipts/${transaction.id}`}>
                                  View receipt
                                </Link>
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No ledger transactions are recorded for this student.
                  </p>
                )}
              </div>
            </div>
          ) : report.selectedStudentId ? (
            <EmptyState
              title="Student statement not found"
              description="The selected student has no fee records in the active school, or the student identifier is invalid."
            />
          ) : report.studentSummaries.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead className="text-right">Fees</TableHead>
                    <TableHead className="text-right">Net due</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead>
                      <span className="sr-only">Statement</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.studentSummaries.map((student) => (
                    <TableRow key={student.studentId}>
                      <TableCell>
                        <p className="font-medium">{student.studentName}</p>
                        <p className="text-xs text-muted-foreground">
                          {student.admissionNumber}
                        </p>
                      </TableCell>
                      <TableCell>
                        {getClassLabel(
                          student.className,
                          student.sectionName,
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {student.feeCount}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatFeeAmount(student.netDue)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatFeeAmount(student.paidAmount)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        {formatFeeAmount(student.balance)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="outline" size="sm">
                          <Link
                            href={getFinanceReportStudentHref(
                              student.studentId,
                              filterState,
                            )}
                          >
                            Open statement
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <EmptyState
              icon={<ReceiptText aria-hidden="true" />}
              title="No student fee records yet"
              description="Assign fee structures to students or record transactions to generate student statements."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
