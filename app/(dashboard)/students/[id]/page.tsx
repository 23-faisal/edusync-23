import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, CalendarClock, UserRound } from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { PageHeader } from "@/components/shared/PageHeader";
import { StudentStatusPanel } from "@/components/students/StudentStatusPanel";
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
  canManageStudents,
  STUDENT_READ_ONLY_NOTICE,
  STUDENT_VIEW_ROLES,
} from "@/lib/students/access";
import {
  formatStudentStatus,
  getStudentStatusBadgeVariant,
} from "@/lib/students/display";
import {
  getStudentAcademicSummary,
  getStudentById,
} from "@/lib/students/queries";

export const metadata: Metadata = {
  title: "Student Profile | EduSync 23",
  description:
    "View a student's profile, class placement, academic summary, and enrollment status.",
};

export default async function StudentProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user, schoolId } = await requireSchoolRoleContext(
    STUDENT_VIEW_ROLES,
  );
  const { id } = await params;
  const student = await getStudentById(schoolId, id);

  if (!student) {
    notFound();
  }

  const canManage = canManageStudents(user);
  const summary = await getStudentAcademicSummary(
    schoolId,
    student.classId,
    student.sectionId,
  );

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Student profile"
        title={student.name}
        description={`Admission ${student.admissionNumber} · ${formatStudentStatus(student.status)}`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/students">
              <ArrowLeft aria-hidden="true" />
              Back to students
            </Link>
          </Button>
        }
      />

      {!canManage ? <ReadOnlyNotice message={STUDENT_READ_ONLY_NOTICE} /> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpen className="size-4" aria-hidden="true" />
                Academic summary
              </CardTitle>
              <CardDescription>
                Current class placement, class teacher, and scheduled learning.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <dl className="grid gap-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Class
                  </dt>
                  <dd className="mt-1 text-sm font-medium">
                    {student.className ?? "Unassigned"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Section
                  </dt>
                  <dd className="mt-1 text-sm font-medium">
                    {student.sectionName ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Academic session
                  </dt>
                  <dd className="mt-1 text-sm font-medium">
                    {student.academicSessionName ?? "—"}
                  </dd>
                </div>
              </dl>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Class teacher
                </p>
                {summary.classTeacher ? (
                  <div className="mt-1">
                    <p className="text-sm font-medium">
                      {summary.classTeacher.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {summary.classTeacher.email}
                    </p>
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {student.classId
                      ? "No class teacher is assigned to this class and section yet."
                      : "Assign a class and section to connect a class teacher."}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <UserRound className="size-3.5" aria-hidden="true" />
                    Assigned subjects
                  </p>
                  {summary.subjects.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {summary.subjects.map((subject) => (
                        <Badge key={subject.id} variant="outline">
                          {subject.name} ({subject.code})
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {student.classId
                        ? "No subject teacher assignments exist for this class and section yet."
                        : "Subjects will appear once the student is assigned to a class and section."}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <CalendarClock className="size-3.5" aria-hidden="true" />
                    Weekly lessons
                  </p>
                  <p className="mt-2 text-2xl font-semibold">
                    {summary.lessonCount}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {summary.lessonCount === 1
                      ? "Scheduled lesson in the class routine"
                      : "Scheduled lessons in the class routine"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="text-base">Personal and admission details</CardTitle>
              <CardDescription>
                Contact information and official admission records.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Email
                  </dt>
                  <dd className="mt-1 break-all text-sm">{student.email}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Admission number
                  </dt>
                  <dd className="mt-1 text-sm">{student.admissionNumber}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Admission date
                  </dt>
                  <dd className="mt-1 text-sm">
                    {formatAcademicDate(student.admissionDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Date of birth
                  </dt>
                  <dd className="mt-1 text-sm">
                    {formatAcademicDate(student.dateOfBirth)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Phone
                  </dt>
                  <dd className="mt-1 text-sm">{student.phone || "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Status
                  </dt>
                  <dd className="mt-1">
                    <Badge variant={getStudentStatusBadgeVariant(student.status)}>
                      {formatStudentStatus(student.status)}
                    </Badge>
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Address
                  </dt>
                  <dd className="mt-1 whitespace-pre-line text-sm">
                    {student.address || "—"}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <StudentStatusPanel
            studentId={student.id}
            studentName={student.name}
            currentStatus={student.status}
            canManage={canManage}
          />

          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="text-base">Portal account</CardTitle>
              <CardDescription>
                Student sign-in account linked to this profile.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Account status</span>
                <Badge variant={student.userIsActive ? "default" : "secondary"}>
                  {student.userIsActive ? "Enabled" : "Disabled"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Non-active student statuses disable portal sign-in until the
                student is marked active again.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
