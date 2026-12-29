import type { Metadata } from "next";
import Link from "next/link";
import {
  BarChart3,
  CalendarCheck,
  Clock,
  NotebookPen,
  PhoneCall,
} from "lucide-react";

import { AttendanceAlertsPanel } from "@/components/attendance/AttendanceAlertsPanel";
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
import { getAttendanceAlertsForUser } from "@/lib/attendance/alert-queries";
import { getSchoolAttendanceStatistics } from "@/lib/attendance/statistics";
import { getRoleLabel } from "@/lib/auth/roles";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Teacher Dashboard | EduSync 23",
  description:
    "Class-teacher absence alerts, attendance tools, and school-scoped teacher resources.",
};

export default async function TeacherDashboardPage() {
  const { user, schoolId, school } = await requireSchoolPermissionContext(
    "school.teacher_dashboard.view",
  );
  const [alerts, attendanceStatistics] = await Promise.all([
    user.role === "class_teacher"
      ? getAttendanceAlertsForUser(schoolId, user)
      : Promise.resolve([]),
    getSchoolAttendanceStatistics(schoolId, user),
  ]);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow={`${school.name} (${school.code})`}
        title={`${getRoleLabel(user.role)} Dashboard`}
        description={`Welcome, ${user.name ?? "Teacher"}. Review attendance tasks, absence alerts, and reports for ${school.name}.`}
        actions={
          <>
            {user.role === "class_teacher" ? (
              <>
                <Button asChild size="sm">
                  <Link href="/lists/attendances">
                    <CalendarCheck aria-hidden="true" />
                    Mark attendance
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/attendance-follow-up">
                    <PhoneCall aria-hidden="true" />
                    Parent follow-up
                  </Link>
                </Button>
              </>
            ) : null}
            <Button asChild variant="outline" size="sm">
              <Link href="/attendance-reports">
                <BarChart3 aria-hidden="true" />
                Attendance reports
              </Link>
            </Button>
          </>
        }
      />

      {user.role === "class_teacher" ? (
        <AttendanceAlertsPanel
          alerts={alerts}
          description="Students in your assigned classes who reached 2 consecutive absent school days or 3 absent school days in the same month."
        />
      ) : null}

      <AttendanceStatisticsPanel
        student={attendanceStatistics.student}
        staff={attendanceStatistics.staff}
        title="Attendance statistics"
        description={
          user.role === "class_teacher"
            ? "Student attendance for your assigned class sections and your own staff attendance in the active school."
            : "Student attendance for your assigned subject sections and your own staff attendance in the active school."
        }
        studentLabel={
          user.role === "class_teacher"
            ? "Assigned student attendance"
            : "Assigned section student attendance"
        }
        staffLabel="My staff attendance"
      />

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <NotebookPen className="size-4" aria-hidden="true" />
            Attendance workspace
          </CardTitle>
          <CardDescription>
            {user.role === "class_teacher"
              ? "Mark daily attendance for your assigned class sections, review history, or check in for work."
              : "Review your attendance history, school reports, and your own staff attendance."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {user.role === "class_teacher" ? (
            <>
              <Button asChild variant="outline" size="sm">
                <Link href="/lists/attendances">Student attendance</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/attendance-follow-up">
                  <PhoneCall aria-hidden="true" />
                  Parent follow-up
                </Link>
              </Button>
            </>
          ) : null}
          <Button asChild variant="outline" size="sm">
            <Link href="/attendance-reports">Attendance reports</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/staff-attendance">
              <Clock aria-hidden="true" />
              Staff attendance
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
