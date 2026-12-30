import type { Metadata } from "next";
import { ClipboardList } from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { ResultsManager } from "@/components/results/ResultsManager";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import { formatExamStatus, getExamStatusBadgeVariant } from "@/lib/exams/display";
import {
  canPublishResults,
  RESULTS_GUEST_READ_ONLY_MESSAGE,
  RESULTS_PUBLISHED_LOCK_NOTICE,
  RESULTS_READ_ONLY_NOTICE,
  RESULTS_TEACHER_READ_ONLY_NOTICE,
} from "@/lib/results/access";
import { getResultsWorkspace } from "@/lib/results/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Results | EduSync 23",
  description:
    "Calculate draft results, review grades, and publish class section results.",
};

type ResultsPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

function getSearchParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0]?.trim() ?? "";
  }

  return value?.trim() ?? "";
}

export default async function ResultsPage({ searchParams }: ResultsPageProps) {
  const { user, schoolId, isGuest } = await requireSchoolPermissionContext(
    "result.draft.view",
  );
  const params = await searchParams;
  const requestedExamId = getSearchParam(params.examId);
  const requestedSectionId = getSearchParam(params.sectionId);

  const workspace = await getResultsWorkspace(schoolId, user, {
    examId: requestedExamId,
    sectionId: requestedSectionId,
  });
  const canPublish = canPublishResults(user);
  const selectedExam = workspace.selectedExam;
  const selectedSection = workspace.selectedSection;
  const canManage =
    canPublish && workspace.canPublishSelected && !workspace.hasPublishedResults;

  let notice: string | null = null;

  if (isGuest) {
    notice = RESULTS_GUEST_READ_ONLY_MESSAGE;
  } else if (!canPublish) {
    notice =
      user.role === "teacher"
        ? RESULTS_TEACHER_READ_ONLY_NOTICE
        : RESULTS_READ_ONLY_NOTICE;
  } else if (workspace.hasPublishedResults) {
    notice = RESULTS_PUBLISHED_LOCK_NOTICE;
  } else if (selectedSection && !workspace.canPublishSelected) {
    notice =
      "You can review this section, but only its assigned class teacher or an administrator can calculate or publish results.";
  }

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Examination results"
        title="Results"
        description="Calculate and store draft results from entered subject marks, then publish them for the class section with scoped permissions and audit history."
      />

      {notice ? <ReadOnlyNotice message={notice} /> : null}

      {workspace.exams.length === 0 ? (
        <EmptyState
          icon={<ClipboardList aria-hidden="true" />}
          title="No examinations yet"
          description="Create an examination and schedule its subjects on the Exams page before calculating results."
        />
      ) : workspace.sections.length === 0 ? (
        <EmptyState
          icon={<ClipboardList aria-hidden="true" />}
          title={
            user.role === "teacher" || user.role === "class_teacher"
              ? "No assigned class sections"
              : "No class sections yet"
          }
          description={
            user.role === "teacher" || user.role === "class_teacher"
              ? "Class sections appear here once you are assigned to a class or subject section."
              : "Add sections to your classes in Academics before calculating results."
          }
        />
      ) : (
        <>
          <form
            method="get"
            className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="results-exam">Examination</Label>
              <select
                id="results-exam"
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

            <div className="flex-1 space-y-1.5">
              <Label htmlFor="results-section">Class section</Label>
              <select
                id="results-section"
                name="sectionId"
                required
                defaultValue={selectedSection?.id ?? ""}
                className={CONTROL_CLASS_NAME}
              >
                <option value="" disabled>
                  Select a class section
                </option>
                {workspace.sections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.className} · Section {section.name}
                  </option>
                ))}
              </select>
            </div>

            <Button type="submit" variant="outline">
              <ClipboardList aria-hidden="true" />
              Load results
            </Button>
          </form>

          {workspace.hasUnavailableSelection ? (
            <ReadOnlyNotice message="The selected examination or class section is not available for results in the active school. Choose another option." />
          ) : null}

          {!selectedExam || !selectedSection ? (
            <EmptyState
              icon={<ClipboardList aria-hidden="true" />}
              title="Select an examination and class section"
              description="Choose an examination and class section, then load the results sheet."
            />
          ) : (
            <section className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold">
                    {selectedExam.name} · {selectedSection.className} · Section{" "}
                    {selectedSection.name}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {workspace.schedules.length}{" "}
                    {workspace.schedules.length === 1
                      ? "subject schedule"
                      : "subject schedules"}{" "}
                    · {workspace.students.length} active{" "}
                    {workspace.students.length === 1 ? "student" : "students"}
                    {workspace.gradingScaleName
                      ? ` · Grading scale: ${workspace.gradingScaleName}`
                      : " · No active grading scale"}
                  </p>
                </div>
                <Badge
                  variant={getExamStatusBadgeVariant(selectedExam.status)}
                >
                  {formatExamStatus(selectedExam.status)}
                </Badge>
              </div>

              {!workspace.gradingScaleName ? (
                <ReadOnlyNotice message="No active grading scale is configured. Results will be calculated without letter grades until an administrator activates a grading scale." />
              ) : null}

              {workspace.schedules.length === 0 ? (
                <EmptyState
                  icon={<ClipboardList aria-hidden="true" />}
                  title="No exam schedules for this class"
                  description="Add subject schedules for this examination and class on the Exams page before calculating results."
                />
              ) : workspace.students.length === 0 ? (
                <EmptyState
                  icon={<ClipboardList aria-hidden="true" />}
                  title="No active students"
                  description="There are no active students enrolled in this class section."
                />
              ) : (
                <ResultsManager
                  key={`${selectedExam.id}:${selectedSection.classId}:${selectedSection.id}`}
                  examId={selectedExam.id}
                  classId={selectedSection.classId}
                  sectionId={selectedSection.id}
                  students={workspace.students}
                  canManage={canManage}
                  hasPublishedResults={workspace.hasPublishedResults}
                />
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
