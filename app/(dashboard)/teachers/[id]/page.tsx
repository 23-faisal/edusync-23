import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CalendarClock,
  Layers,
  UserRound,
} from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { PageHeader } from "@/components/shared/PageHeader";
import { TeacherStatusPanel } from "@/components/teachers/TeacherStatusPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatAcademicDate } from "@/lib/academic/display";
import { requireSchoolRoleContext } from "@/lib/schools/context";
import {
  canManageTeachers,
  TEACHER_READ_ONLY_NOTICE,
  TEACHER_VIEW_ROLES,
} from "@/lib/teachers/access";
import {
  formatTeacherStatus,
  getTeacherStatusBadgeVariant,
} from "@/lib/teachers/display";
import {
  getTeacherAssignments,
  getTeacherById,
} from "@/lib/teachers/queries";

export const metadata: Metadata = {
  title: "Teacher Profile | EduSync 23",
  description:
    "View a teacher's profile, employment details, and class and subject assignments.",
};

export default async function TeacherProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user, schoolId } = await requireSchoolRoleContext(
    TEACHER_VIEW_ROLES,
  );
  const { id } = await params;
  const teacher = await getTeacherById(schoolId, id);

  if (!teacher) {
    notFound();
  }

  const canManage = canManageTeachers(user);
  const assignments = await getTeacherAssignments(schoolId, teacher.id);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Teacher profile"
        title={teacher.name}
        description={`Employee ${teacher.employeeId} · ${formatTeacherStatus(teacher.status)}`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/teachers">
              <ArrowLeft aria-hidden="true" />
              Back to teachers
            </Link>
          </Button>
        }
      />

      {!canManage ? (
        <ReadOnlyNotice message={TEACHER_READ_ONLY_NOTICE} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpen className="size-4" aria-hidden="true" />
                Teaching assignments
              </CardTitle>
              <CardDescription>
                Classes, sections, and subjects assigned to this teacher.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <dl className="grid gap-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Class teacher roles
                  </dt>
                  <dd className="mt-1 text-sm font-medium">
                    {teacher.classAssignmentCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Subject assignments
                  </dt>
                  <dd className="mt-1 text-sm font-medium">
                    {teacher.subjectAssignmentCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Subjects
                  </dt>
                  <dd className="mt-1 text-sm font-medium">
                    {teacher.subjects.length}
                  </dd>
                </div>
              </dl>

              <div className="space-y-3">
                <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <Layers className="size-3.5" aria-hidden="true" />
                  Class teacher assignments
                </p>
                {assignments.classAssignments.length > 0 ? (
                  <ul className="space-y-2">
                    {assignments.classAssignments.map((assignment) => (
                      <li
                        key={assignment.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
                      >
                        <div>
                          <p className="text-sm font-medium">
                            {assignment.className}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Section {assignment.sectionName} ·{" "}
                            {assignment.academicSessionName}
                          </p>
                        </div>
                        <Badge variant="outline">Class teacher</Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-sm text-muted-foreground">
                    This teacher is not assigned as a class teacher yet.
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <CalendarClock className="size-3.5" aria-hidden="true" />
                  Subject assignments
                </p>
                {assignments.subjectAssignments.length > 0 ? (
                  <ul className="space-y-2">
                    {assignments.subjectAssignments.map((assignment) => (
                      <li
                        key={assignment.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
                      >
                        <div>
                          <p className="text-sm font-medium">
                            {assignment.subjectName} ({assignment.subjectCode})
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {assignment.className} · Section{" "}
                            {assignment.sectionName} ·{" "}
                            {assignment.academicSessionName}
                          </p>
                        </div>
                        <Badge variant="outline">Subject teacher</Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-sm text-muted-foreground">
                    This teacher has no subject assignments yet. Assign classes
                    and subjects from Academic assignments.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="text-base">
                Professional and contact details
              </CardTitle>
              <CardDescription>
                Employment, qualification, and contact information.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Email
                  </dt>
                  <dd className="mt-1 break-all text-sm">{teacher.email}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Employee ID
                  </dt>
                  <dd className="mt-1 text-sm">{teacher.employeeId}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Qualification
                  </dt>
                  <dd className="mt-1 text-sm">
                    {teacher.qualification || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Joining date
                  </dt>
                  <dd className="mt-1 text-sm">
                    {formatAcademicDate(teacher.joiningDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Phone
                  </dt>
                  <dd className="mt-1 text-sm">{teacher.phone || "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Status
                  </dt>
                  <dd className="mt-1">
                    <Badge variant={getTeacherStatusBadgeVariant(teacher.status)}>
                      {formatTeacherStatus(teacher.status)}
                    </Badge>
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Address
                  </dt>
                  <dd className="mt-1 whitespace-pre-line text-sm">
                    {teacher.address || "—"}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <TeacherStatusPanel
            teacherId={teacher.id}
            teacherName={teacher.name}
            currentStatus={teacher.status}
            canManage={canManage}
          />

          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserRound className="size-4" aria-hidden="true" />
                Portal account
              </CardTitle>
              <CardDescription>
                Teacher sign-in account linked to this profile.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Account status</span>
                <Badge variant={teacher.userIsActive ? "default" : "secondary"}>
                  {teacher.userIsActive ? "Enabled" : "Disabled"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Inactive and on-leave statuses disable portal sign-in until the
                teacher is marked active again.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
