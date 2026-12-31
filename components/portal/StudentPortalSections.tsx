import {
  ArrowUpRight,
  CalendarCheck,
  ClipboardList,
  Download,
  FileText,
  ReceiptText,
  Wallet,
} from "lucide-react";
import Link from "next/link";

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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatAcademicDate } from "@/lib/academic/display";
import {
  formatAttendanceStatus,
  formatExamResultStatus,
  formatFeeStatus,
  formatPaymentMethod,
  formatPortalAmount,
  getAttendanceStatusBadgeVariant,
  getExamResultStatusBadgeVariant,
  getFeeStatusBadgeVariant,
} from "@/lib/portal/display";
import {
  formatPaymentTransactionType,
  formatSignedTransactionAmount,
  getPaymentTransactionBadgeVariant,
} from "@/lib/payments/display";
import { buildPortalFinanceView } from "@/lib/portal/finance";
import type { PortalStudentRecord } from "@/lib/portal/queries";
import { getReportCardHref } from "@/lib/results/links";
import { formatSchoolDateTime } from "@/lib/schools/display";

function SectionEmptyState({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <EmptyState icon={icon} title={title} description={description} />
  );
}

export function StudentPortalSections({
  record,
  today,
}: {
  record: PortalStudentRecord;
  today?: string | Date;
}) {
  const { profile, attendance, results, marks, fees, payments } = record;
  const finance = buildPortalFinanceView({ fees, payments, today });
  const { summary: financeSummary } = finance;
  const resultByExamId = new Map(
    results.map((result) => [result.examId, result]),
  );

  const summaryCards = [
    {
      label: "Attendance records",
      value: attendance.summary.total,
      detail: `${attendance.summary.present} present · ${attendance.summary.absent} absent`,
      icon: CalendarCheck,
    },
    {
      label: "Published results",
      value: results.length,
      detail: "Only official results are shown",
      icon: ClipboardList,
    },
    {
      label: "Outstanding fees",
      value: formatPortalAmount(financeSummary.totalBalance),
      detail: `${financeSummary.feeCount} fee ${
        financeSummary.feeCount === 1 ? "item" : "items"
      } · ${financeSummary.overdueFeeCount} overdue`,
      icon: Wallet,
    },
    {
      label: "Net payments recorded",
      value: formatPortalAmount(financeSummary.netPayments),
      detail: `${financeSummary.paymentCount} ledger ${
        financeSummary.paymentCount === 1 ? "entry" : "entries"
      } · ${formatPortalAmount(financeSummary.totalReversals)} reversed`,
      icon: ReceiptText,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="bg-white" size="sm">
              <CardHeader>
                <CardDescription>{card.label}</CardDescription>
                <CardTitle className="text-xl tabular-nums">
                  {card.value}
                </CardTitle>
                <Icon
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">{card.detail}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarCheck className="size-4" aria-hidden="true" />
            Attendance
          </CardTitle>
          <CardDescription>
            Attendance recorded for {profile.name} in the active school.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge variant="default">Present {attendance.summary.present}</Badge>
            <Badge variant="destructive">
              Absent {attendance.summary.absent}
            </Badge>
            <Badge variant="outline">Late {attendance.summary.late}</Badge>
            <Badge variant="secondary">
              Excused {attendance.summary.excused}
            </Badge>
          </div>

          {attendance.records.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendance.records.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>{formatAcademicDate(entry.date)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={getAttendanceStatusBadgeVariant(entry.status)}
                      >
                        {formatAttendanceStatus(entry.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">
                      {entry.remarks || "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <SectionEmptyState
              icon={<CalendarCheck aria-hidden="true" />}
              title="No attendance records yet"
              description="Attendance entries marked by the school will appear here."
            />
          )}
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardList className="size-4" aria-hidden="true" />
            Published results
          </CardTitle>
          <CardDescription>
            Official exam results and subject marks published by the school.
            Draft results are never shown here.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {results.length > 0 ? (
            <div className="space-y-5">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Exam</TableHead>
                    <TableHead>Marks</TableHead>
                    <TableHead>Percentage</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Report card</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((result) => (
                    <TableRow key={result.id}>
                      <TableCell>
                        <p className="font-medium">{result.examName}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatAcademicDate(result.examStartDate)} –{" "}
                          {formatAcademicDate(result.examEndDate)}
                        </p>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {result.obtainedMarks} / {result.totalMarks}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {result.percentage.toFixed(2)}%
                      </TableCell>
                      <TableCell>
                        {result.grade ?? "—"}
                        {result.gradePoint !== null
                          ? ` (${result.gradePoint})`
                          : ""}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={getExamResultStatusBadgeVariant(
                            result.status,
                          )}
                        >
                          {formatExamResultStatus(result.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="outline" size="sm">
                          <Link
                            href={getReportCardHref(
                              profile.id,
                              result.examId,
                            )}
                          >
                            View report card
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {marks.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Subject marks
                  </p>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Exam</TableHead>
                        <TableHead>Subject</TableHead>
                        <TableHead>Marks</TableHead>
                        <TableHead>Remarks</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {marks.map((mark) => (
                        <TableRow key={mark.id}>
                          <TableCell>{mark.examName}</TableCell>
                          <TableCell>
                            <p className="font-medium">{mark.subjectName}</p>
                            <p className="text-xs text-muted-foreground">
                              {mark.subjectCode} ·{" "}
                              {formatAcademicDate(mark.examDate)}
                            </p>
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {mark.isAbsent
                              ? "Absent"
                              : `${mark.marksObtained} / ${mark.maxMarks}`}
                          </TableCell>
                          <TableCell className="whitespace-normal text-muted-foreground">
                            {resultByExamId.get(mark.examId)?.grade
                              ? `Grade ${resultByExamId.get(mark.examId)?.grade}`
                              : "—"}
                            {mark.remarks ? ` · ${mark.remarks}` : ""}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : null}
            </div>
          ) : (
            <SectionEmptyState
              icon={<ClipboardList aria-hidden="true" />}
              title="No published results yet"
              description="Results appear here after the school publishes them."
            />
          )}
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="size-4" aria-hidden="true" />
            Fees
          </CardTitle>
          <CardDescription>
            Assigned fee breakdown, discounts, dues, payments, and outstanding
            balances for {profile.name}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {financeSummary.feeCount > 0 ? (
            <>
              <dl className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-3 xl:grid-cols-6">
                <div>
                  <dt className="text-xs text-muted-foreground">Amount due</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {formatPortalAmount(financeSummary.totalAmountDue)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Discounts</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {formatPortalAmount(financeSummary.totalDiscount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Net billed</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {formatPortalAmount(financeSummary.totalNetDue)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Paid</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {formatPortalAmount(financeSummary.totalPaid)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Balance</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {formatPortalAmount(financeSummary.totalBalance)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Overdue</dt>
                  <dd className="mt-1 font-semibold tabular-nums text-destructive">
                    {formatPortalAmount(financeSummary.overdueBalance)}
                  </dd>
                  <dd className="text-[11px] text-muted-foreground">
                    {financeSummary.overdueFeeCount} overdue{" "}
                    {financeSummary.overdueFeeCount === 1 ? "item" : "items"}
                  </dd>
                </div>
              </dl>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fee</TableHead>
                      <TableHead>Due date</TableHead>
                      <TableHead className="text-right">Amount due</TableHead>
                      <TableHead className="text-right">Discount</TableHead>
                      <TableHead className="text-right">Net due</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {finance.fees.map((fee) => (
                      <TableRow key={fee.id}>
                        <TableCell>
                          <p className="font-medium">{fee.categoryName}</p>
                          <p className="text-xs text-muted-foreground">
                            {fee.structureName} · {fee.academicSessionName}
                          </p>
                        </TableCell>
                        <TableCell>{formatAcademicDate(fee.dueDate)}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatPortalAmount(fee.amountDue)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatPortalAmount(fee.discount)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatPortalAmount(fee.netDue)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatPortalAmount(fee.paidAmount)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-medium">
                          {formatPortalAmount(fee.balance)}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            <Badge variant={getFeeStatusBadgeVariant(fee.status)}>
                              {formatFeeStatus(fee.status)}
                            </Badge>
                            {fee.isOverdue && fee.status !== "overdue" ? (
                              <Badge variant="destructive">Overdue</Badge>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          ) : (
            <SectionEmptyState
              icon={<Wallet aria-hidden="true" />}
              title="No fee records yet"
              description="Fees assigned to this student will appear here."
            />
          )}
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ReceiptText className="size-4" aria-hidden="true" />
            Payments and receipts
          </CardTitle>
          <CardDescription>
            Immutable fee ledger entries, refunds and voids, and authorized
            receipt downloads for {profile.name}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {finance.payments.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Receipt</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Fee</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Paid at</TableHead>
                    <TableHead className="text-right">Receipt actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {finance.payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>
                        <p className="font-mono text-xs">
                          {payment.receiptNumber}
                        </p>
                        {payment.reference ? (
                          <p className="text-xs text-muted-foreground">
                            Ref: {payment.reference}
                          </p>
                        ) : null}
                        {payment.relatedPaymentId ? (
                          <Link
                            href={`/receipts/${payment.relatedPaymentId}`}
                            className="text-xs underline-offset-4 hover:underline"
                          >
                            Original receipt
                          </Link>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={getPaymentTransactionBadgeVariant(
                            payment.transactionType,
                          )}
                        >
                          {formatPaymentTransactionType(
                            payment.transactionType,
                          )}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <p>{payment.categoryName}</p>
                        <p className="text-xs text-muted-foreground">
                          {payment.structureName}
                        </p>
                        {payment.notes ? (
                          <p className="text-xs text-muted-foreground">
                            {payment.notes}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatSignedTransactionAmount(
                          payment.amount,
                          payment.transactionType,
                        )}
                      </TableCell>
                      <TableCell>
                        {formatPaymentMethod(payment.method)}
                      </TableCell>
                      <TableCell>
                        {formatSchoolDateTime(payment.paidAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button asChild variant="outline" size="sm">
                            <a href={`/receipts/${payment.id}/download`}>
                              <Download aria-hidden="true" />
                              Download PDF
                            </a>
                          </Button>
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/receipts/${payment.id}`}>
                              <FileText aria-hidden="true" />
                              View receipt
                              <ArrowUpRight aria-hidden="true" />
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <SectionEmptyState
              icon={<ReceiptText aria-hidden="true" />}
              title="No payments recorded yet"
              description="Payments, refunds, voids, and downloadable receipt records will appear here."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
