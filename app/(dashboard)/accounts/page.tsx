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
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Accounts users can reconcile school finance records from the
            finance and receipts workspaces as those modules are enabled for
            this school. Admin accounts remain read-only for finance.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
