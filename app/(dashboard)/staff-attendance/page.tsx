import type { Metadata } from "next";
import { CalendarCheck, Users } from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import {
  StaffAttendanceAdminForm,
  StaffSelfAttendanceForm,
} from "@/components/attendance/StaffAttendanceForms";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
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
import { formatSchoolDateTime } from "@/lib/schools/display";
import { formatAcademicDate } from "@/lib/academic/display";
import {
  STAFF_ATTENDANCE_GUEST_READ_ONLY_MESSAGE,
  STAFF_ATTENDANCE_ROLE_READ_ONLY_MESSAGE,
  canCorrectStaffAttendance,
  canSelfMarkStaffAttendance,
  isAttendanceStaffRole,
} from "@/lib/attendance/access";
import {
  formatAttendanceStatus,
  getAttendanceStatusBadgeVariant,
} from "@/lib/attendance/display";
import {
  getActiveStaffOptions,
  getOwnStaffAttendanceForDate,
  getStaffAttendanceHistory,
} from "@/lib/attendance/staff-queries";
import { getRoleLabel } from "@/lib/auth/roles";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Staff Attendance | EduSync 23",
  description:
    "Staff self check-in, administrator on-behalf marking and corrections, and school-scoped staff attendance history.",
};

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export default async function StaffAttendancePage() {
  const { user, schoolId, isGuest } = await requireSchoolPermissionContext(
    "attendance.view",
  );
  const today = getTodayIsoDate();
  const canSelf = canSelfMarkStaffAttendance(user);
  const canCorrect = canCorrectStaffAttendance(user);
  const isStaffRole = isAttendanceStaffRole(user.role);

  if (!isGuest && !isStaffRole) {
    return (
      <div className="space-y-6 p-4">
        <PageHeader
          title="Staff attendance"
          description="Staff self check-in, on-behalf marking, corrections, and history for the active school."
        />
        <ReadOnlyNotice message={STAFF_ATTENDANCE_ROLE_READ_ONLY_MESSAGE} />
      </div>
    );
  }

  const historyScope =
    isGuest || canCorrect ? {} : { staffUserId: user.id };
  const [staffOptions, history, todayAttendance] = await Promise.all([
    canCorrect ? getActiveStaffOptions(schoolId) : Promise.resolve([]),
    getStaffAttendanceHistory(schoolId, historyScope),
    canSelf
      ? getOwnStaffAttendanceForDate(schoolId, user.id, today)
      : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        title="Staff attendance"
        description="Self check-in, on-behalf marking, corrections, and attendance history for staff in the active school."
      />

      {isGuest ? (
        <ReadOnlyNotice message={STAFF_ATTENDANCE_GUEST_READ_ONLY_MESSAGE} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {canSelf ? (
          <StaffSelfAttendanceForm
            defaultDate={today}
            todayAttendance={todayAttendance}
          />
        ) : !canCorrect ? (
          <ReadOnlyNotice message={STAFF_ATTENDANCE_ROLE_READ_ONLY_MESSAGE} />
        ) : null}

        {canCorrect ? (
          <StaffAttendanceAdminForm
            staffOptions={staffOptions}
            defaultDate={today}
          />
        ) : null}
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="size-4" aria-hidden="true" />
            {canCorrect || isGuest ? "School staff history" : "My history"}
          </CardTitle>
          <CardDescription>
            {canCorrect || isGuest
              ? "Recent staff attendance entries recorded in the active school."
              : "Your own staff attendance entries recorded in the active school."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck aria-hidden="true" />}
              title="No staff attendance recorded yet"
              description={
                canCorrect || isGuest
                  ? "Staff check-ins and administrator-marked entries will appear here."
                  : "Your self check-ins will appear here after you mark your first attendance."
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    {canCorrect || isGuest ? <TableHead>Staff</TableHead> : null}
                    <TableHead>Status</TableHead>
                    <TableHead>Remarks</TableHead>
                    <TableHead>Recorded by</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>{formatAcademicDate(entry.date)}</TableCell>
                      {canCorrect || isGuest ? (
                        <TableCell>
                          <p className="font-medium">{entry.staffName}</p>
                          <p className="text-xs text-muted-foreground">
                            {getRoleLabel(entry.staffRole)}
                            {entry.staffUsername
                              ? ` · ${entry.staffUsername}`
                              : ""}
                          </p>
                        </TableCell>
                      ) : null}
                      <TableCell>
                        <Badge
                          variant={getAttendanceStatusBadgeVariant(
                            entry.status,
                          )}
                        >
                          {formatAttendanceStatus(entry.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-normal text-muted-foreground">
                        {entry.remarks || "—"}
                      </TableCell>
                      <TableCell>
                        <p>{entry.recordedByName ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatSchoolDateTime(entry.updatedAt)}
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
