import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, ReceiptText } from "lucide-react";

import { AttendanceStatisticsPanel } from "@/components/attendance/AttendanceStatisticsPanel";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getSchoolAttendanceStatistics } from "@/lib/attendance/statistics";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Accounts Dashboard | EduSync 23",
  description:
    "School-scoped attendance statistics and accounts workspace for the active school.",
};

export default async function AccountsDashboardPage() {
  const { user, school, schoolId } = await requireSchoolPermissionContext(
    "school.accounts_dashboard.view",
  );
  const attendanceStatistics = await getSchoolAttendanceStatistics(
    schoolId,
    user,
  );

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow={`${school.name} (${school.code})`}
        title="Accounts Dashboard"
        description={`Welcome, ${user.name ?? "Accounts"}. Review school-scoped attendance statistics alongside fee collection, dues, transactions, and receipts for ${school.code}.`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/attendance-reports">
              <BarChart3 aria-hidden="true" />
              Attendance reports
            </Link>
          </Button>
        }
      />

      <AttendanceStatisticsPanel
        student={attendanceStatistics.student}
        staff={attendanceStatistics.staff}
        title="School attendance summary"
        description="School-wide student and staff attendance statistics for the active school."
      />

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ReceiptText className="size-4" aria-hidden="true" />
            Finance workspace
          </CardTitle>
          <CardDescription>
            Fee collection, invoices, transactions, and receipts for{" "}
            {school.name}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Accounts users manage fee categories, fee structures, and student
            dues from the finance workspaces and reconcile school finance
            records as later finance modules are enabled. Admin accounts remain
            read-only for finance.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/fees">
                <ReceiptText aria-hidden="true" />
                Open fee setup
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/student-fees">
                <ReceiptText aria-hidden="true" />
                Student fees
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/payments">
                <ReceiptText aria-hidden="true" />
                Payments &amp; ledger
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/finance/reports">
                <BarChart3 aria-hidden="true" />
                Finance reports
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
