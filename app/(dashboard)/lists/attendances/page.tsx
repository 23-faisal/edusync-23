import type { Metadata } from "next";
import { CalendarCheck, CalendarDays } from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { AttendanceRosterForm } from "@/components/attendance/AttendanceRosterForm";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatAcademicDate } from "@/lib/academic/display";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import { isoDateSchema } from "@/lib/academic/validation";
import {
  ATTENDANCE_GUEST_READ_ONLY_MESSAGE,
  ATTENDANCE_ROLE_READ_ONLY_MESSAGE,
  canCorrectStudentAttendance,
  canMarkStudentAttendance,
} from "@/lib/attendance/access";
import {
  getAttendanceRoster,
  getAttendanceSectionOptions,
} from "@/lib/attendance/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Attendance | EduSync 23",
  description:
    "Mark daily student attendance by class and section, and review recorded entries.",
};

type AttendancesPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

function getSearchParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0]?.trim() ?? "";
  }

  return value?.trim() ?? "";
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export default async function AttendancesPage({
  searchParams,
}: AttendancesPageProps) {
  const { user, schoolId, isGuest } = await requireSchoolPermissionContext(
    "attendance.view",
  );
  const canMark = canMarkStudentAttendance(user);
  const canCorrect = canCorrectStudentAttendance(user);

  if (!canMark && !isGuest) {
    return (
      <div className="space-y-6 p-4">
        <PageHeader
          title="Attendance"
          description="Mark daily student attendance by class and section for the active school."
        />
        <ReadOnlyNotice message={ATTENDANCE_ROLE_READ_ONLY_MESSAGE} />
      </div>
    );
  }

  const params = await searchParams;
  const options = await getAttendanceSectionOptions(schoolId, user);

  const requestedSectionId = getSearchParam(params.sectionId);
  const requestedDate = getSearchParam(params.date);
  const date = isoDateSchema.safeParse(requestedDate).success
    ? requestedDate
    : getTodayIsoDate();
  const selectedOption = requestedSectionId
    ? options.find((option) => option.id === requestedSectionId)
    : options[0];
  const hasUnavailableSelection = Boolean(
    requestedSectionId && !selectedOption,
  );
  const roster = selectedOption
    ? await getAttendanceRoster(
        schoolId,
        selectedOption.classId,
        selectedOption.id,
        date,
      )
    : [];

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        title="Attendance"
        description="Mark daily student attendance by class and section for the active school, or review recorded entries."
      />

      {isGuest ? (
        <ReadOnlyNotice message={ATTENDANCE_GUEST_READ_ONLY_MESSAGE} />
      ) : null}

      {options.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck aria-hidden="true" />}
          title={
            canMark && user.role === "class_teacher"
              ? "No assigned class sections"
              : "No classes and sections yet"
          }
          description={
            canMark && user.role === "class_teacher"
              ? "You are not assigned as the class teacher for any section in the active school. Ask an administrator to update class assignments."
              : "Create classes and sections in Academics before marking attendance."
          }
        />
      ) : (
        <>
          <form
            method="get"
            className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="attendance-section">Class and section</Label>
              <select
                id="attendance-section"
                name="sectionId"
                required
                defaultValue={selectedOption?.id ?? ""}
                className={CONTROL_CLASS_NAME}
              >
                <option value="" disabled>
                  Select a class and section
                </option>
                {options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.className} · Section {option.name} (
                    {option.academicSessionName})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 sm:w-52">
              <Label htmlFor="attendance-date">Date</Label>
              <Input
                id="attendance-date"
                name="date"
                type="date"
                required
                defaultValue={date}
              />
            </div>

            <Button type="submit" variant="outline">
              <CalendarDays aria-hidden="true" />
              Load roster
            </Button>
          </form>

          {hasUnavailableSelection ? (
            <ReadOnlyNotice message="The selected class or section is not available for attendance marking in the active school. Choose another class and section." />
          ) : !selectedOption ? (
            <EmptyState
              icon={<CalendarCheck aria-hidden="true" />}
              title="Select a class and section"
              description="Choose a class and section, then load the roster for the selected date."
            />
          ) : (
            <section className="space-y-3">
              <div>
                <h2 className="text-base font-semibold">
                  {selectedOption.className} · Section {selectedOption.name}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {formatAcademicDate(date)} · {roster.length} active{" "}
                  {roster.length === 1 ? "student" : "students"}
                </p>
              </div>

              {roster.length === 0 ? (
                <EmptyState
                  icon={<CalendarCheck aria-hidden="true" />}
                  title="No active students"
                  description="There are no active students enrolled in this class and section."
                />
              ) : (
                <AttendanceRosterForm
                  key={`${selectedOption.classId}:${selectedOption.id}:${date}`}
                  classId={selectedOption.classId}
                  sectionId={selectedOption.id}
                  date={date}
                  students={roster}
                  canEdit={canMark}
                  canCorrect={canCorrect}
                />
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
