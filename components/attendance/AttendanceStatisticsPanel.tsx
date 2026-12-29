import Link from "next/link";
import { BarChart3, GraduationCap, Users } from "lucide-react";

import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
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
import type {
  AttendanceStatusCounts,
  ParentAttendanceStatistics,
  PlatformAttendanceStatistics,
} from "@/lib/attendance/statistics";

function formatRate(rate: number): string {
  return `${Number.isInteger(rate) ? rate : rate.toFixed(1)}%`;
}

function AttendanceMetricGrid({
  summary,
}: {
  summary: AttendanceStatusCounts;
}) {
  const metrics = [
    { label: "Total records", value: summary.total },
    { label: "Present", value: summary.present },
    { label: "Absent", value: summary.absent },
    { label: "Late", value: summary.late },
    { label: "Excused", value: summary.excused },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {metrics.map((metric) => (
        <div
          key={metric.label}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
        >
          <p className="text-xs text-muted-foreground">{metric.label}</p>
          <p className="text-lg font-semibold tabular-nums">{metric.value}</p>
        </div>
      ))}
    </div>
  );
}

function AttendanceGroup({
  label,
  summary,
}: {
  label: string;
  summary: AttendanceStatusCounts;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{label}</h3>
        <Badge variant="outline">
          Attendance rate: {formatRate(summary.attendanceRate)}
        </Badge>
      </div>
      <AttendanceMetricGrid summary={summary} />
    </div>
  );
}

export function AttendanceStatisticsPanel({
  student,
  staff,
  title = "Attendance overview",
  description = "Recorded student and staff attendance statistics within your role scope.",
  studentLabel = "Student attendance",
  staffLabel = "Staff attendance",
}: {
  student: AttendanceStatusCounts;
  staff?: AttendanceStatusCounts;
  title?: string;
  description?: string;
  studentLabel?: string;
  staffLabel?: string;
}) {
  return (
    <Card className="bg-white">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="size-4" aria-hidden="true" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div
          className={
            staff
              ? "grid gap-6 lg:grid-cols-2"
              : "grid gap-6"
          }
        >
          <AttendanceGroup label={studentLabel} summary={student} />
          {staff ? (
            <AttendanceGroup label={staffLabel} summary={staff} />
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function ParentAttendanceStatisticsPanel({
  statistics,
}: {
  statistics: ParentAttendanceStatistics;
}) {
  return (
    <Card className="bg-white">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="size-4" aria-hidden="true" />
              Children&apos;s attendance
            </CardTitle>
            <CardDescription>
              Attendance statistics for your linked children only.
            </CardDescription>
          </div>
          <Badge variant="outline">
            Overall rate: {formatRate(statistics.totals.attendanceRate)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {statistics.children.length === 0 ? (
          <EmptyState
            icon={<GraduationCap aria-hidden="true" />}
            title="No linked children"
            description="Attendance statistics appear after a student is linked to your parent account."
          />
        ) : (
          <div className="space-y-4">
            {statistics.children.map((child) => (
              <div
                key={child.studentId}
                className="rounded-xl border border-slate-200 p-4"
              >
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-slate-900">
                      {child.studentName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {child.admissionNumber}
                      {child.className ? ` · ${child.className}` : ""}
                      {child.sectionName
                        ? ` · Section ${child.sectionName}`
                        : ""}
                    </p>
                  </div>
                  <Badge variant="outline">
                    {formatRate(child.summary.attendanceRate)} present
                  </Badge>
                </div>
                <AttendanceMetricGrid summary={child.summary} />
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function PlatformAttendanceStatisticsPanel({
  statistics,
}: {
  statistics: PlatformAttendanceStatistics;
}) {
  const summaryCards = [
    {
      label: "Schools",
      value: statistics.totals.schools,
      detail: "Included in platform statistics",
    },
    {
      label: "Student records",
      value: statistics.totals.student.total,
      detail: `Rate ${formatRate(statistics.totals.student.attendanceRate)}`,
    },
    {
      label: "Staff records",
      value: statistics.totals.staff.total,
      detail: `Rate ${formatRate(statistics.totals.staff.attendanceRate)}`,
    },
  ];

  return (
    <div className="space-y-4">
      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="size-4" aria-hidden="true" />
            Attendance across schools
          </CardTitle>
          <CardDescription>
            Platform-wide student and staff attendance statistics by school.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {summaryCards.map((card) => (
              <div
                key={card.label}
                className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <p className="text-xs text-muted-foreground">{card.label}</p>
                <p className="text-2xl font-semibold tabular-nums">
                  {card.value}
                </p>
                <p className="text-xs text-muted-foreground">{card.detail}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="size-4" aria-hidden="true" />
            School attendance summary
          </CardTitle>
          <CardDescription>
            Student and staff attendance counts and present rates for each
            school.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {statistics.schools.length === 0 ? (
            <EmptyState
              icon={<BarChart3 aria-hidden="true" />}
              title="No school attendance data"
              description="Attendance statistics appear after schools record student or staff attendance."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>School</TableHead>
                    <TableHead>Student records</TableHead>
                    <TableHead>Student rate</TableHead>
                    <TableHead>Staff records</TableHead>
                    <TableHead>Staff rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {statistics.schools.map((school) => (
                    <TableRow key={school.schoolId}>
                      <TableCell>
                        <Link
                          href={`/super-admin/schools/${school.schoolId}`}
                          className="font-medium hover:underline"
                        >
                          {school.schoolName}
                        </Link>
                        <p className="font-mono text-xs text-muted-foreground">
                          {school.schoolCode}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium tabular-nums">
                          {school.student.total}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {school.student.present} present ·{" "}
                          {school.student.absent} absent ·{" "}
                          {school.student.late} late ·{" "}
                          {school.student.excused} excused
                        </p>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatRate(school.student.attendanceRate)}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium tabular-nums">
                          {school.staff.total}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {school.staff.present} present ·{" "}
                          {school.staff.absent} absent ·{" "}
                          {school.staff.late} late ·{" "}
                          {school.staff.excused} excused
                        </p>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatRate(school.staff.attendanceRate)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
