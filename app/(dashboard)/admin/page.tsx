import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  GraduationCap,
  Layers,
  PhoneCall,
  School,
  Users,
  Users2,
} from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { AttendanceAlertsPanel } from "@/components/attendance/AttendanceAlertsPanel";
import { AttendanceStatisticsPanel } from "@/components/attendance/AttendanceStatisticsPanel";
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
import { getAttendanceAlertsForUser } from "@/lib/attendance/alert-queries";
import { getSchoolAttendanceStatistics } from "@/lib/attendance/statistics";
import { getAdminDashboardSummary } from "@/lib/dashboard/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "School Dashboard | EduSync 23",
  description:
    "School-scoped overview of students, teachers, academic structure, and staff.",
};

export default async function AdminPage() {
  const { user, school, schoolId, isGuest } =
    await requireSchoolPermissionContext("school.dashboard.view");
  const [summary, alerts, attendanceStatistics] = await Promise.all([
    getAdminDashboardSummary(schoolId),
    getAttendanceAlertsForUser(schoolId, user),
    getSchoolAttendanceStatistics(schoolId, user),
  ]);

  const stats = [
    {
      label: "Students",
      value: summary.totalStudents,
      detail: `${summary.activeStudents} active`,
      icon: GraduationCap,
    },
    {
      label: "Teachers",
      value: summary.totalTeachers,
      detail: `${summary.activeTeachers} active`,
      icon: Users,
    },
    {
      label: "Parents",
      value: summary.totalParents,
      detail: "Linked guardian accounts",
      icon: Users2,
    },
    {
      label: "Staff accounts",
      value: summary.totalStaff,
      detail: `${summary.activeStaff} active`,
      icon: School,
    },
    {
      label: "Classes",
      value: summary.totalClasses,
      detail: `${summary.totalSections} sections`,
      icon: Layers,
    },
    {
      label: "Subjects",
      value: summary.totalSubjects,
      detail: "In the school catalogue",
      icon: BookOpen,
    },
  ];

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="School dashboard"
        title={school.name}
        description={
          summary.activeSessionName
            ? `Active academic session: ${summary.activeSessionName}. All figures are scoped to this school.`
            : "No active academic session is selected. All figures are scoped to this school."
        }
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/students">
                Students
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/attendance-follow-up">
                <PhoneCall aria-hidden="true" />
                Attendance follow-up
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/academic/sessions">
                Academic setup
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Badge variant="outline" className="font-mono">
          {school.code}
        </Badge>
        <span aria-hidden="true">·</span>
        <span>{school.status === "active" ? "Active school" : school.status}</span>
      </div>

      {isGuest ? (
        <ReadOnlyNotice message="Guest preview mode is read-only. You are viewing the designated preview school and cannot change school records." />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="bg-white" size="sm">
              <CardHeader>
                <CardDescription>{stat.label}</CardDescription>
                <CardAction>
                  <Icon
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </CardAction>
                <CardTitle className="text-2xl tabular-nums">
                  {stat.value}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">{stat.detail}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <AttendanceStatisticsPanel
        student={attendanceStatistics.student}
        staff={attendanceStatistics.staff}
        title="School attendance statistics"
        description="Recorded student and staff attendance counts and present rates for the active school."
      />

      <AttendanceAlertsPanel
        alerts={alerts}
        title="School absence alerts"
        description="Consecutive and monthly student absence alerts for classes assigned to class teachers in this school."
        readOnly={isGuest}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="size-4" aria-hidden="true" />
              Academic management
            </CardTitle>
            <CardDescription>
              Sessions, classes, sections, subjects, assignments, and routine
              for this school.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/academic/sessions">Sessions</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/academic/classes">Classes</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/academic/sections">Sections</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/academic/subjects">Subjects</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/academic/assignments">Assignments</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/academic/routine">Class routine</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="size-4" aria-hidden="true" />
              People and directories
            </CardTitle>
            <CardDescription>
              Manage students and teachers, or browse the school directories.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/students">Manage students</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/teachers">Manage teachers</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/parents">Manage parents</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/lists/students">Student directory</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/lists/teacher">Teacher directory</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/users">Manage school accounts</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
