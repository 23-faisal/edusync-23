import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import {
  ArrowLeft,
  CalendarRange,
  MessageSquareText,
  PhoneCall,
  Users2,
} from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { ParentContactForm } from "@/components/attendance/ParentContactForm";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PARENT_CONTACT_GUEST_READ_ONLY_MESSAGE } from "@/lib/attendance/access";
import {
  formatAttendanceParentContactMethod,
  getTelHref,
} from "@/lib/attendance/display";
import {
  getParentContactStudentDetail,
  getParentContactStudents,
} from "@/lib/attendance/parent-contact-queries";
import { formatSchoolDateTime } from "@/lib/schools/display";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Attendance Follow-up | EduSync 23",
  description:
    "Class-teacher parent contact workflow for student absence follow-up with stored parent phone numbers and contact history.",
};

type AttendanceFollowUpPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

function getSearchParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0]?.trim() ?? "";
  }

  return value?.trim() ?? "";
}

function ParentPhone({
  phone,
}: {
  phone: string | null;
}) {
  const telHref = getTelHref(phone);

  if (!phone) {
    return <span className="text-muted-foreground">No phone stored</span>;
  }

  if (!telHref) {
    return <span>{phone}</span>;
  }

  return (
    <a
      href={telHref}
      className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
    >
      <PhoneCall className="size-3.5" aria-hidden="true" />
      {phone}
    </a>
  );
}

export default async function AttendanceFollowUpPage({
  searchParams,
}: AttendanceFollowUpPageProps) {
  const { user, schoolId, school, isGuest } =
    await requireSchoolPermissionContext("attendance.parent_contact.view");
  const params = await searchParams;
  const requestedStudentId = getSearchParam(params.studentId);
  const requestedAlertId = getSearchParam(params.alertId);
  const alertId = z.uuid().safeParse(requestedAlertId).success
    ? requestedAlertId
    : undefined;

  const students = await getParentContactStudents(schoolId, user);
  const selectedStudent = requestedStudentId
    ? await getParentContactStudentDetail(schoolId, user, requestedStudentId)
    : null;
  const hasUnavailableStudent = Boolean(
    requestedStudentId && !selectedStudent,
  );

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow={`${school.name} (${school.code})`}
        title="Attendance follow-up"
        description="Review stored parent phone numbers, log manual contact attempts, and keep communication history for student absences."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/attendance-reports">
                <CalendarRange aria-hidden="true" />
                Attendance reports
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/lists/attendances">Student attendance</Link>
            </Button>
          </>
        }
      />

      {isGuest ? (
        <ReadOnlyNotice message={PARENT_CONTACT_GUEST_READ_ONLY_MESSAGE} />
      ) : null}

      {hasUnavailableStudent ? (
        <ReadOnlyNotice message="The selected student is not available in your assigned classes or does not exist in the active school." />
      ) : null}

      {selectedStudent ? (
        <>
          <div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/attendance-follow-up">
                <ArrowLeft aria-hidden="true" />
                Back to student list
              </Link>
            </Button>
          </div>

          <Card className="bg-white">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Users2 className="size-4" aria-hidden="true" />
                    {selectedStudent.name}
                  </CardTitle>
                  <CardDescription>
                    {selectedStudent.admissionNumber}
                    {selectedStudent.className
                      ? ` · ${selectedStudent.className}`
                      : ""}
                    {selectedStudent.sectionName
                      ? ` · Section ${selectedStudent.sectionName}`
                      : ""}
                  </CardDescription>
                </div>
                <Badge variant="outline">Parent contact follow-up</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {selectedStudent.parentId ? (
                <dl className="grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-muted-foreground">Parent / guardian</dt>
                    <dd className="font-medium">
                      {selectedStudent.parentName ?? "Linked parent"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Relationship</dt>
                    <dd className="font-medium capitalize">
                      {selectedStudent.relationship ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Stored phone</dt>
                    <dd>
                      <ParentPhone phone={selectedStudent.parentPhone} />
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No parent or guardian is linked to this student yet. Contact
                  attempts can still be logged and will appear in the history
                  below.
                </p>
              )}
            </CardContent>
          </Card>

          {isGuest ? null : (
            <ParentContactForm
              studentId={selectedStudent.id}
              alertId={alertId}
              parentName={selectedStudent.parentName}
            />
          )}

          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquareText className="size-4" aria-hidden="true" />
                Communication history
              </CardTitle>
              <CardDescription>
                Manual contact attempts logged by school staff for{" "}
                {selectedStudent.name}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {selectedStudent.history.length === 0 ? (
                <EmptyState
                  icon={<MessageSquareText aria-hidden="true" />}
                  title="No contact attempts logged"
                  description="Log a phone call, message, or meeting to start the communication history for this student."
                />
              ) : (
                <ul className="space-y-3">
                  {selectedStudent.history.map((entry) => (
                    <li
                      key={entry.id}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary">
                              {formatAttendanceParentContactMethod(entry.method)}
                            </Badge>
                            {entry.alertId ? (
                              <Badge variant="outline">Absence alert</Badge>
                            ) : null}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {formatSchoolDateTime(entry.contactedAt)}
                            {entry.recordedByName
                              ? ` · Logged by ${entry.recordedByName}`
                              : ""}
                            {entry.parentName
                              ? ` · Parent: ${entry.parentName}`
                              : ""}
                          </p>
                        </div>
                        {entry.parentPhone ? (
                          <ParentPhone phone={entry.parentPhone} />
                        ) : null}
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">
                        {entry.note}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users2 className="size-4" aria-hidden="true" />
              Students for follow-up
            </CardTitle>
            <CardDescription>
              {user.role === "class_teacher"
                ? "Active students in your assigned classes and sections."
                : "Active students in the active school."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {students.length === 0 ? (
              <EmptyState
                icon={<Users2 aria-hidden="true" />}
                title="No students available"
                description="No active students were found in your attendance follow-up scope."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Class / section</TableHead>
                      <TableHead>Parent / guardian</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead className="text-right">Follow-up</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell>
                          <p className="font-medium">{student.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {student.admissionNumber}
                          </p>
                        </TableCell>
                        <TableCell>
                          <p>{student.className ?? "—"}</p>
                          <p className="text-xs text-muted-foreground">
                            Section {student.sectionName ?? "—"}
                          </p>
                        </TableCell>
                        <TableCell>
                          {student.parentName ? (
                            <>
                              <p>{student.parentName}</p>
                              <p className="text-xs capitalize text-muted-foreground">
                                {student.relationship ?? "—"}
                              </p>
                            </>
                          ) : (
                            <span className="text-muted-foreground">
                              No parent linked
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <ParentPhone phone={student.parentPhone} />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild variant="outline" size="sm">
                            <Link
                              href={`/attendance-follow-up?studentId=${student.id}`}
                            >
                              Open follow-up
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
