import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, Eye } from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { ReportCard } from "@/components/results/ReportCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import { formatMarksNumber } from "@/lib/marks/display";
import {
  formatExamResultStatus,
  getExamResultStatusBadgeVariant,
} from "@/lib/portal/display";
import {
  formatResultGrade,
  formatResultPercentage,
  formatResultPublicationStatus,
  getResultPublicationBadgeVariant,
} from "@/lib/results/display";
import { getReportCardHref } from "@/lib/results/links";
import { getReportCardsWorkspace } from "@/lib/results/report-cards";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Report Cards | EduSync 23",
  description:
    "View published report cards for yourself or linked children, and school-scoped results for staff.",
};

type ReportCardsPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

function getSearchParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0]?.trim() ?? "";
  }

  return value?.trim() ?? "";
}

function getPageDescription(role: string): string {
  if (role === "student") {
    return "View your own published report cards with subject marks, grades, and publication details. Draft results are never shown.";
  }

  if (role === "parent") {
    return "View published report cards for your linked children with subject marks, grades, and publication details. Draft results and other families are never shown.";
  }

  return "Browse school-scoped results for the active school and open individual student report cards.";
}

export default async function ReportCardsPage({
  searchParams,
}: ReportCardsPageProps) {
  const { user, schoolId, school, isGuest } =
    await requireSchoolPermissionContext("result.view");
  const params = await searchParams;
  const requestedExamId = getSearchParam(params.examId);
  const requestedStudentId = getSearchParam(params.studentId);

  const workspace = await getReportCardsWorkspace(schoolId, user, {
    examId: requestedExamId,
    studentId: requestedStudentId,
  });
  const isLearner =
    workspace.mode === "self" || workspace.mode === "linked_children";
  const selectedExam = workspace.selectedExam;
  const selectedStudent = workspace.selectedStudent;
  const formKey = [
    workspace.mode,
    selectedExam?.id ?? "no-exam",
    selectedStudent?.id ?? "no-student",
    workspace.exams.length,
    workspace.students.length,
  ].join(":");

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Academic records"
        title="Report cards"
        description={getPageDescription(user.role)}
      />

      {isGuest ? (
        <ReadOnlyNotice message="Guest preview mode is read-only. Report cards are limited to the designated preview school." />
      ) : null}

      {workspace.hasUnavailableSelection ? (
        <ReadOnlyNotice message="The selected student or examination is not available in your scope. Choose another option from the filters below." />
      ) : null}

      {workspace.mode === "self" && workspace.students.length === 0 ? (
        <EmptyState
          icon={<ClipboardList aria-hidden="true" />}
          title={
            workspace.hasUnavailableSelection
              ? "Report card unavailable"
              : "Student profile not linked"
          }
          description={
            workspace.hasUnavailableSelection
              ? "You can only view report cards for your own student account."
              : "Your account does not have a student profile in this school yet, so no report cards are available."
          }
        />
      ) : workspace.mode === "linked_children" &&
        workspace.students.length === 0 ? (
        <EmptyState
          icon={<ClipboardList aria-hidden="true" />}
          title="No linked children yet"
          description="Your school administrator must link a student account to your parent profile before report cards appear here."
        />
      ) : (
        <>
          {workspace.exams.length > 0 ||
          workspace.mode === "linked_children" ? (
            <form
              key={formKey}
              method="get"
              className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-end"
            >
              {workspace.mode === "linked_children" ? (
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="report-card-child">Child</Label>
                  <select
                    id="report-card-child"
                    name="studentId"
                    required
                    defaultValue={selectedStudent?.id ?? ""}
                    className={CONTROL_CLASS_NAME}
                  >
                    <option value="" disabled>
                      Select a linked child
                    </option>
                    {workspace.students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name} · {student.admissionNumber}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {workspace.mode === "school" ? (
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="report-card-student">Student</Label>
                  <select
                    id="report-card-student"
                    name="studentId"
                    defaultValue={selectedStudent?.id ?? ""}
                    className={CONTROL_CLASS_NAME}
                  >
                    <option value="">All students / select a student</option>
                    {workspace.students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name} · {student.admissionNumber}
                        {student.className
                          ? ` · ${student.className}`
                          : ""}
                        {student.sectionName
                          ? ` · Section ${student.sectionName}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {workspace.exams.length > 0 ? (
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="report-card-exam">Examination</Label>
                  <select
                    id="report-card-exam"
                    name="examId"
                    required
                    defaultValue={selectedExam?.id ?? ""}
                    className={CONTROL_CLASS_NAME}
                  >
                    <option value="" disabled>
                      Select an examination
                    </option>
                    {workspace.exams.map((exam) => (
                      <option key={exam.id} value={exam.id}>
                        {exam.name} · {exam.academicSessionName}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <Button type="submit" variant="outline">
                <ClipboardList aria-hidden="true" />
                Load report card
              </Button>
            </form>
          ) : null}

          {isLearner ? (
            <p className="text-xs text-muted-foreground">
              {workspace.mode === "self"
                ? "Only your own published results are visible here."
                : "Only published results for children linked to your parent account are visible here."}
            </p>
          ) : null}

          {workspace.exams.length === 0 &&
          !workspace.hasUnavailableSelection ? (
            <EmptyState
              icon={<ClipboardList aria-hidden="true" />}
              title={
                isLearner
                  ? "No published results yet"
                  : "No examinations yet"
              }
              description={
                isLearner
                  ? "Published exam results will appear here after the school publishes them."
                  : "Create an examination and publish results from the Results workspace before report cards appear here."
              }
            />
          ) : null}

          {workspace.mode === "school" && selectedExam ? (
            <section className="space-y-3">
              <div>
                <h2 className="text-base font-semibold">
                  School results · {selectedExam.name}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {workspace.results.length}{" "}
                  {workspace.results.length === 1 ? "result" : "results"} in
                  your school scope for this examination.
                </p>
              </div>

              {workspace.results.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Class</TableHead>
                        <TableHead>Marks</TableHead>
                        <TableHead>Percentage</TableHead>
                        <TableHead>Grade</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Publication</TableHead>
                        <TableHead className="text-right">
                          Report card
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {workspace.results.map((result) => (
                        <TableRow
                          key={result.resultId}
                          className={
                            selectedStudent?.id === result.studentId
                              ? "bg-slate-50"
                              : undefined
                          }
                        >
                          <TableCell>
                            <p className="font-medium">
                              {result.studentName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {result.admissionNumber}
                            </p>
                          </TableCell>
                          <TableCell>
                            {result.className ?? "Unassigned"}
                            {result.sectionName
                              ? ` · Section ${result.sectionName}`
                              : ""}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {formatMarksNumber(result.obtainedMarks)} /{" "}
                            {formatMarksNumber(result.totalMarks)}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {formatResultPercentage(result.percentage)}
                          </TableCell>
                          <TableCell>
                            {formatResultGrade(
                              result.grade,
                              result.gradePoint,
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={getExamResultStatusBadgeVariant(
                                result.status,
                              )}
                            >
                              {formatExamResultStatus(result.status)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={getResultPublicationBadgeVariant(
                                result.publicationStatus,
                              )}
                            >
                              {formatResultPublicationStatus(
                                result.publicationStatus,
                              )}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button asChild variant="outline" size="sm">
                              <Link
                                href={getReportCardHref(
                                  result.studentId,
                                  selectedExam.id,
                                )}
                              >
                                <Eye aria-hidden="true" />
                                View
                              </Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <EmptyState
                  icon={<ClipboardList aria-hidden="true" />}
                  title="No results for this examination"
                  description="No student results are available for the selected examination within your viewing scope."
                />
              )}
            </section>
          ) : null}

          {workspace.reportCard ? (
            <ReportCard
              reportCard={workspace.reportCard}
              schoolName={school.name}
              schoolCode={school.code}
            />
          ) : selectedExam && selectedStudent ? (
            <EmptyState
              icon={<ClipboardList aria-hidden="true" />}
              title="No report card available"
              description="No result is available for this student in the selected examination within your viewing scope."
            />
          ) : selectedExam && workspace.mode === "school" ? (
            <EmptyState
              icon={<ClipboardList aria-hidden="true" />}
              title="Select a student to open a report card"
              description="Choose a student from the filters above or use the View action in the school results table."
            />
          ) : workspace.exams.length > 0 ? (
            <EmptyState
              icon={<ClipboardList aria-hidden="true" />}
              title="Select an examination"
              description="Choose an examination to load the available report card."
            />
          ) : null}
        </>
      )}
    </div>
  );
}
