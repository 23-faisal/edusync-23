import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarRange,
  Filter,
  GraduationCap,
  RotateCcw,
  Users,
} from "lucide-react";

import { EmptyState } from "@/components/shared/EmptyState";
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
import {
  ATTENDANCE_STATUS_OPTIONS,
  formatAttendanceStatus,
  getAttendanceStatusBadgeVariant,
} from "@/lib/attendance/display";
import {
  getAttendanceReportSections,
  getAttendanceReportStudents,
  getStaffAttendanceReport,
  getStudentAttendanceReport,
} from "@/lib/attendance/report-queries";
import { getActiveStaffOptions } from "@/lib/attendance/staff-queries";
import {
  ATTENDANCE_STATUSES,
  type AttendanceStatusValue,
} from "@/lib/attendance/validation";
import { getRoleLabel } from "@/lib/auth/roles";
import { can } from "@/lib/auth/permissions";
import { formatSchoolDateTime } from "@/lib/schools/display";
import { requireSchoolPermissionContext } from "@/lib/schools/context";
import type { UserRole } from "@/lib/db/schema/auth";

export const metadata: Metadata = {
  title: "Attendance Reports | EduSync 23",
  description:
    "School-scoped student and staff attendance history with date, class, section, person, and status filters.",
};

type AttendanceReportsPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const FULL_REPORT_ROLES: readonly UserRole[] = [
  "admin",
  "super_admin",
  "accounts",
];

function getSearchParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0]?.trim() ?? "";
  }

  return value?.trim() ?? "";
}

function validDateValue(value: string): string {
  return isoDateSchema.safeParse(value).success ? value : "";
}

function validStatusValue(value: string): AttendanceStatusValue | "" {
  return (ATTENDANCE_STATUSES as readonly string[]).includes(value)
    ? (value as AttendanceStatusValue)
    : "";
}

export default async function AttendanceReportsPage({
  searchParams,
}: AttendanceReportsPageProps) {
  const { user, schoolId, school } = await requireSchoolPermissionContext(
    "attendance.report.view",
  );
  const params = await searchParams;
  const reportType =
    getSearchParam(params.type) === "staff" ? "staff" : "students";
  const fromDate = validDateValue(getSearchParam(params.from));
  const toDate = validDateValue(getSearchParam(params.to));
  const status = validStatusValue(getSearchParam(params.status));
  const canViewAllStaff = FULL_REPORT_ROLES.includes(user.role);
  const canContactParent = can(user, "attendance.parent_contact.view");

  const sections = await getAttendanceReportSections(schoolId, user);
  const classOptions = [
    ...new Map(
      sections.map((section) => [
        section.classId,
        { id: section.classId, name: section.className },
      ]),
    ).values(),
  ];

  const requestedClassId = getSearchParam(params.classId);
  const classId = classOptions.some((option) => option.id === requestedClassId)
    ? requestedClassId
    : "";
  const requestedSectionId = getSearchParam(params.sectionId);
  const selectedSection = sections.find(
    (section) => section.id === requestedSectionId,
  );
  const sectionId =
    selectedSection && (!classId || selectedSection.classId === classId)
      ? selectedSection.id
      : "";

  const students =
    reportType === "students"
      ? await getAttendanceReportStudents(schoolId, user, {
          classId: classId || undefined,
          sectionId: sectionId || undefined,
        })
      : [];
  const requestedStudentId = getSearchParam(params.studentId);
  const studentId = students.some(
    (student) => student.id === requestedStudentId,
  )
    ? requestedStudentId
    : "";

  const staffOptions = canViewAllStaff
    ? await getActiveStaffOptions(schoolId)
    : [];
  const requestedStaffId = getSearchParam(params.staffId);
  const staffId =
    canViewAllStaff &&
    staffOptions.some((staff) => staff.id === requestedStaffId)
      ? requestedStaffId
      : "";

  const studentReport =
    reportType === "students"
      ? await getStudentAttendanceReport(schoolId, user, {
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          classId: classId || undefined,
          sectionId: sectionId || undefined,
          studentId: studentId || undefined,
          status: status || undefined,
        })
      : { records: [], summary: { total: 0, present: 0, absent: 0, late: 0, excused: 0 } };

  const staffReport =
    reportType === "staff"
      ? await getStaffAttendanceReport(schoolId, user, {
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          staffUserId: staffId || undefined,
          status: status || undefined,
        })
      : { records: [], summary: { total: 0, present: 0, absent: 0, late: 0, excused: 0 } };

  const summary =
    reportType === "staff" ? staffReport.summary : studentReport.summary;
  const summaryCards = [
    { label: "Total records", value: summary.total },
    { label: "Present", value: summary.present },
    { label: "Absent", value: summary.absent },
    { label: "Late", value: summary.late },
    { label: "Excused", value: summary.excused },
  ];

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow={`${school.name} (${school.code})`}
        title="Attendance reports"
        description="Review student and staff attendance history within your school and role scope."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/lists/attendances">Student attendance</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/staff-attendance">Staff attendance</Link>
            </Button>
          </>
        }
      />

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Filter className="size-4" aria-hidden="true" />
            Report filters
          </CardTitle>
          <CardDescription>
            {canViewAllStaff
              ? "Filter student attendance or staff attendance for the active school."
              : "Student reports are limited to your assigned classes and sections. Staff reports show your own attendance only."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form method="get" className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="report-type">Report type</Label>
                <select
                  id="report-type"
                  name="type"
                  defaultValue={reportType}
                  className={CONTROL_CLASS_NAME}
                >
                  <option value="students">Student attendance</option>
                  <option value="staff">Staff attendance</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="report-from">From date</Label>
                <Input
                  id="report-from"
                  name="from"
                  type="date"
                  defaultValue={fromDate}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="report-to">To date</Label>
                <Input
                  id="report-to"
                  name="to"
                  type="date"
                  defaultValue={toDate}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="report-status">Status</Label>
                <select
                  id="report-status"
                  name="status"
                  defaultValue={status}
                  className={CONTROL_CLASS_NAME}
                >
                  <option value="">All statuses</option>
                  {ATTENDANCE_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {reportType === "students" ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="report-class">Class</Label>
                  <select
                    id="report-class"
                    name="classId"
                    defaultValue={classId}
                    className={CONTROL_CLASS_NAME}
                  >
                    <option value="">All classes</option>
                    {classOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="report-section">Section</Label>
                  <select
                    id="report-section"
                    name="sectionId"
                    defaultValue={sectionId}
                    className={CONTROL_CLASS_NAME}
                  >
                    <option value="">All sections</option>
                    {sections.map((section) => (
                      <option key={section.id} value={section.id}>
                        {section.className} · Section {section.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="report-student">Student</Label>
                  <select
                    id="report-student"
                    name="studentId"
                    defaultValue={studentId}
                    className={CONTROL_CLASS_NAME}
                  >
                    <option value="">All students</option>
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name} ({student.admissionNumber})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                {canViewAllStaff ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="report-staff">Staff member</Label>
                    <select
                      id="report-staff"
                      name="staffId"
                      defaultValue={staffId}
                      className={CONTROL_CLASS_NAME}
                    >
                      <option value="">All staff</option>
                      {staffOptions.map((staff) => (
                        <option key={staff.id} value={staff.id}>
                          {staff.name} ({getRoleLabel(staff.role)})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground sm:col-span-3">
                    Staff attendance reports for your role only include your
                    own records.
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button type="submit">
                <Filter aria-hidden="true" />
                Apply filters
              </Button>
              <Button asChild variant="outline">
                <Link href="/attendance-reports">
                  <RotateCcw aria-hidden="true" />
                  Reset filters
                </Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {summaryCards.map((card) => (
          <Card key={card.label} className="bg-white" size="sm">
            <CardHeader>
              <CardDescription>{card.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {card.value}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarRange className="size-4" aria-hidden="true" />
            {reportType === "staff"
              ? "Staff attendance history"
              : "Student attendance history"}
          </CardTitle>
          <CardDescription>
            {reportType === "staff"
              ? "Records matching the selected staff, date, and status filters within your scope."
              : "Records matching the selected class, section, student, date, and status filters within your scope."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {reportType === "students" ? (
            studentReport.records.length === 0 ? (
              <EmptyState
                icon={<GraduationCap aria-hidden="true" />}
                title="No student attendance found"
                description="No student attendance records match the selected filters in your school and role scope."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Class / section</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Remarks</TableHead>
                      <TableHead>Recorded by</TableHead>
                      {canContactParent ? (
                        <TableHead>Follow-up</TableHead>
                      ) : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {studentReport.records.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell>{formatAcademicDate(record.date)}</TableCell>
                        <TableCell>
                          <p className="font-medium">{record.studentName}</p>
                          <p className="text-xs text-muted-foreground">
                            {record.admissionNumber}
                          </p>
                        </TableCell>
                        <TableCell>
                          <p>{record.className ?? "—"}</p>
                          <p className="text-xs text-muted-foreground">
                            Section {record.sectionName ?? "—"}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={getAttendanceStatusBadgeVariant(
                              record.status,
                            )}
                          >
                            {formatAttendanceStatus(record.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-normal text-muted-foreground">
                          {record.remarks || "—"}
                        </TableCell>
                        <TableCell>
                          <p>{record.recordedByName ?? "—"}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatSchoolDateTime(record.updatedAt)}
                          </p>
                        </TableCell>
                        {canContactParent ? (
                          <TableCell>
                            <Button asChild variant="outline" size="sm">
                              <Link
                                href={`/attendance-follow-up?studentId=${record.studentId}`}
                              >
                                Contact parent
                              </Link>
                            </Button>
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )
          ) : staffReport.records.length === 0 ? (
            <EmptyState
              icon={<Users aria-hidden="true" />}
              title="No staff attendance found"
              description="No staff attendance records match the selected filters in your school and role scope."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Staff member</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Remarks</TableHead>
                    <TableHead>Recorded by</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staffReport.records.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>{formatAcademicDate(record.date)}</TableCell>
                      <TableCell>
                        <p className="font-medium">{record.staffName}</p>
                        <p className="text-xs text-muted-foreground">
                          {getRoleLabel(record.staffRole)}
                          {record.staffUsername
                            ? ` · ${record.staffUsername}`
                            : ""}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={getAttendanceStatusBadgeVariant(
                            record.status,
                          )}
                        >
                          {formatAttendanceStatus(record.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-normal text-muted-foreground">
                        {record.remarks || "—"}
                      </TableCell>
                      <TableCell>
                        <p>{record.recordedByName ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatSchoolDateTime(record.updatedAt)}
                        </p>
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
