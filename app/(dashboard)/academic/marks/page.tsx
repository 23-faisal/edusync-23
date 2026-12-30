import type { Metadata } from "next";
import { NotebookPen } from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { MarksEntryForm } from "@/components/marks/MarksEntryForm";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatAcademicDate } from "@/lib/academic/display";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import {
  MARKS_GUEST_READ_ONLY_MESSAGE,
  MARKS_PUBLISHED_LOCK_NOTICE,
  MARKS_READ_ONLY_NOTICE,
  MARKS_RESULTS_PUBLISHED_LOCK_NOTICE,
  canEnterMarks,
} from "@/lib/marks/access";
import { formatExamStatus, getExamStatusBadgeVariant } from "@/lib/exams/display";
import { getMarksWorkspace } from "@/lib/marks/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Marks Entry | EduSync 23",
  description:
    "Enter subject-wise examination marks by class section with role-scoped access.",
};

type MarksPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

function getSearchParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0]?.trim() ?? "";
  }

  return value?.trim() ?? "";
}

export default async function MarksPage({ searchParams }: MarksPageProps) {
  const { user, schoolId, isGuest } = await requireSchoolPermissionContext(
    "result.draft.view",
  );
  const params = await searchParams;
  const requestedScheduleId = getSearchParam(params.scheduleId);
  const requestedSectionId = getSearchParam(params.sectionId);

  const workspace = await getMarksWorkspace(schoolId, user, {
    scheduleId: requestedScheduleId,
    sectionId: requestedSectionId,
  });
  const canEnter = canEnterMarks(user);
  const selectedSchedule = workspace.selectedSchedule;
  const selectedSection = workspace.selectedSection;
  const isPublished = selectedSchedule?.examStatus === "published";
  const resultsPublished = workspace.resultsPublished;
  const canEdit = canEnter && !isPublished && !resultsPublished;

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Examination marks"
        title="Marks entry"
        description="Enter subject-wise marks for each class section, with permissions scoped to assigned classes, subjects, and sections."
      />

      {isGuest ? (
        <ReadOnlyNotice message={MARKS_GUEST_READ_ONLY_MESSAGE} />
      ) : !canEnter ? (
        <ReadOnlyNotice message={MARKS_READ_ONLY_NOTICE} />
      ) : isPublished && selectedSchedule ? (
        <ReadOnlyNotice message={MARKS_PUBLISHED_LOCK_NOTICE} />
      ) : resultsPublished ? (
        <ReadOnlyNotice message={MARKS_RESULTS_PUBLISHED_LOCK_NOTICE} />
      ) : null}

      {workspace.schedules.length === 0 ? (
        <EmptyState
          icon={<NotebookPen aria-hidden="true" />}
          title={
            user.role === "teacher" || user.role === "class_teacher"
              ? "No assigned exam schedules"
              : "No exam schedules yet"
          }
          description={
            user.role === "teacher" || user.role === "class_teacher"
              ? "Exam schedules appear here once you are assigned to the relevant class or subject and an administrator schedules the examination."
              : "Create an examination and add class subject schedules on the Exams page before entering marks."
          }
        />
      ) : (
        <>
          <form
            method="get"
            className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="marks-schedule">Examination schedule</Label>
              <select
                id="marks-schedule"
                name="scheduleId"
                required
                defaultValue={selectedSchedule?.id ?? ""}
                className={CONTROL_CLASS_NAME}
              >
                <option value="" disabled>
                  Select an examination schedule
                </option>
                {workspace.schedules.map((schedule) => (
                  <option key={schedule.id} value={schedule.id}>
                    {schedule.examName} · {schedule.className} ·{" "}
                    {schedule.subjectName} (
                    {formatAcademicDate(schedule.examDate)})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 lg:w-48">
              <Label htmlFor="marks-section">Section</Label>
              <select
                id="marks-section"
                name="sectionId"
                required
                defaultValue={selectedSection?.id ?? ""}
                disabled={workspace.sections.length === 0}
                className={CONTROL_CLASS_NAME}
              >
                {workspace.sections.length === 0 ? (
                  <option value="">No sections available</option>
                ) : (
                  <>
                    <option value="" disabled>
                      Select a section
                    </option>
                    {workspace.sections.map((section) => (
                      <option key={section.id} value={section.id}>
                        Section {section.name}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>

            <Button type="submit" variant="outline">
              <NotebookPen aria-hidden="true" />
              Load marks sheet
            </Button>
          </form>

          {workspace.hasUnavailableSelection ? (
            <ReadOnlyNotice message="The selected examination schedule is not available for marks entry in the active school. Choose another examination schedule." />
          ) : !selectedSchedule ? (
            <EmptyState
              icon={<NotebookPen aria-hidden="true" />}
              title="Select an examination schedule"
              description="Choose an examination schedule and class section, then load the marks sheet."
            />
          ) : (
            <section className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold">
                    {selectedSchedule.examName} · {selectedSchedule.className}{" "}
                    · {selectedSchedule.subjectName}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {formatAcademicDate(selectedSchedule.examDate)} · Maximum{" "}
                    {selectedSchedule.maxMarks} marks · Passing{" "}
                    {selectedSchedule.passingMarks} marks
                    {selectedSection
                      ? ` · Section ${selectedSection.name}`
                      : ""}
                    {workspace.roster.length > 0
                      ? ` · ${workspace.roster.length} active ${
                          workspace.roster.length === 1
                            ? "student"
                            : "students"
                        }`
                      : ""}
                  </p>
                </div>
                <Badge
                  variant={getExamStatusBadgeVariant(
                    selectedSchedule.examStatus,
                  )}
                >
                  {formatExamStatus(selectedSchedule.examStatus)}
                </Badge>
              </div>

              {workspace.sections.length === 0 ? (
                <EmptyState
                  icon={<NotebookPen aria-hidden="true" />}
                  title={
                    user.role === "teacher" ||
                    user.role === "class_teacher"
                      ? "No assigned sections"
                      : "No sections for this class"
                  }
                  description={
                    user.role === "teacher" ||
                    user.role === "class_teacher"
                      ? "You are not assigned to a section for this examination schedule. Ask an administrator to update subject or class assignments."
                      : "Add sections to this class in Academics before entering marks."
                  }
                />
              ) : !selectedSection ? (
                <EmptyState
                  icon={<NotebookPen aria-hidden="true" />}
                  title="Select a section"
                  description="Choose a class section, then load the marks sheet."
                />
              ) : workspace.roster.length === 0 ? (
                <EmptyState
                  icon={<NotebookPen aria-hidden="true" />}
                  title="No active students"
                  description="There are no active students enrolled in this class section."
                />
              ) : (
                <MarksEntryForm
                  key={`${selectedSchedule.id}:${selectedSection.id}`}
                  examScheduleId={selectedSchedule.id}
                  sectionId={selectedSection.id}
                  maxMarks={selectedSchedule.maxMarks}
                  students={workspace.roster}
                  canEdit={canEdit}
                />
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
