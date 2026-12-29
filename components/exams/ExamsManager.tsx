"use client";

import { Plus, SquarePen, Trash2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { AcademicFormDialog } from "@/components/academic/AcademicFormDialog";
import { FieldError } from "@/components/academic/FormHelpers";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatAcademicDate } from "@/lib/academic/display";
import type { AcademicFormState } from "@/lib/academic/action-state";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import {
  createExamAction,
  createExamScheduleAction,
  deleteExamAction,
  deleteExamScheduleAction,
  updateExamAction,
  updateExamScheduleAction,
} from "@/lib/exams/actions";
import {
  EXAM_STATUSES,
  formatExamDateRange,
  formatExamStatus,
  formatExamTimeAndDuration,
  getExamStatusBadgeVariant,
  toExamTimeInputValue,
} from "@/lib/exams/display";
import type {
  ExamClassOption,
  ExamListRow,
  ExamScheduleRow,
  ExamSessionOption,
  ExamSubjectOption,
} from "@/lib/exams/types";
import { EXAM_MANAGEMENT_STATUSES } from "@/lib/exams/validation";

type ExamFieldsProps = {
  state: AcademicFormState;
  pending: boolean;
  sessions: ExamSessionOption[];
  exam?: ExamListRow;
};

function ExamFields({ state, pending, sessions, exam }: ExamFieldsProps) {
  const prefix = exam ? `exam-edit-${exam.id}` : "exam-create";
  const selectedSessionId =
    exam?.academicSessionId ??
    sessions.find((session) => session.isActive)?.id ??
    sessions[0]?.id ??
    "";
  const selectedStatus =
    exam && (EXAM_MANAGEMENT_STATUSES as readonly string[]).includes(exam.status)
      ? exam.status
      : "draft";

  return (
    <>
      {exam ? <input type="hidden" name="id" value={exam.id} /> : null}

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-name`}>Examination name</Label>
        <Input
          id={`${prefix}-name`}
          name="name"
          defaultValue={exam?.name ?? ""}
          placeholder="Midterm Examination"
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.name ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.name} />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-session`}>Academic session</Label>
        <select
          id={`${prefix}-session`}
          name="academicSessionId"
          defaultValue={selectedSessionId}
          required
          disabled={pending}
          aria-invalid={
            state.fieldErrors?.academicSessionId ? true : undefined
          }
          className={CONTROL_CLASS_NAME}
        >
          {sessions.length === 0 ? (
            <option value="">No academic sessions available</option>
          ) : null}
          {sessions.map((session) => (
            <option key={session.id} value={session.id}>
              {session.name}
              {session.isActive ? " (active)" : ""}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.academicSessionId} />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-description`}>Description (optional)</Label>
        <Textarea
          id={`${prefix}-description`}
          name="description"
          defaultValue={exam?.description ?? ""}
          placeholder="Scope, instructions, or notes about the examination."
          rows={3}
          disabled={pending}
          aria-invalid={state.fieldErrors?.description ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.description} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-start-date`}>Start date (optional)</Label>
          <Input
            id={`${prefix}-start-date`}
            name="startDate"
            type="date"
            defaultValue={exam?.startDate ?? ""}
            disabled={pending}
            aria-invalid={state.fieldErrors?.startDate ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.startDate} />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${prefix}-end-date`}>End date (optional)</Label>
          <Input
            id={`${prefix}-end-date`}
            name="endDate"
            type="date"
            defaultValue={exam?.endDate ?? ""}
            disabled={pending}
            aria-invalid={state.fieldErrors?.endDate ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.endDate} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-status`}>Status</Label>
        <select
          id={`${prefix}-status`}
          name="status"
          defaultValue={selectedStatus}
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.status ? true : undefined}
          className={CONTROL_CLASS_NAME}
        >
          {EXAM_MANAGEMENT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {formatExamStatus(status)}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.status} />
      </div>
    </>
  );
}

type ExamScheduleFieldsProps = {
  state: AcademicFormState;
  pending: boolean;
  exams: ExamListRow[];
  classes: ExamClassOption[];
  subjects: ExamSubjectOption[];
  schedule?: ExamScheduleRow;
};

function ExamScheduleFields({
  state,
  pending,
  exams,
  classes,
  subjects,
  schedule,
}: ExamScheduleFieldsProps) {
  const prefix = schedule
    ? `exam-schedule-edit-${schedule.id}`
    : "exam-schedule-create";
  const [selectedExamId, setSelectedExamId] = useState(
    schedule?.examId ?? exams[0]?.id ?? "",
  );
  const selectedExam = exams.find((exam) => exam.id === selectedExamId);
  const availableClasses = selectedExam
    ? classes.filter(
        (schoolClass) =>
          schoolClass.academicSessionId === selectedExam.academicSessionId,
      )
    : [];
  const defaultClassId =
    schedule && schedule.examId === selectedExamId
      ? schedule.classId
      : (availableClasses[0]?.id ?? "");

  return (
    <>
      {schedule ? (
        <input type="hidden" name="id" value={schedule.id} />
      ) : null}

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-exam`}>Examination</Label>
        <select
          id={`${prefix}-exam`}
          name="examId"
          value={selectedExamId}
          onChange={(event) => setSelectedExamId(event.target.value)}
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.examId ? true : undefined}
          className={CONTROL_CLASS_NAME}
        >
          {exams.length === 0 ? (
            <option value="">No editable examinations available</option>
          ) : null}
          {exams.map((exam) => (
            <option key={exam.id} value={exam.id}>
              {exam.name} · {exam.academicSessionName}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.examId} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-class`}>Class</Label>
          <select
            key={selectedExamId}
            id={`${prefix}-class`}
            name="classId"
            defaultValue={defaultClassId}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.classId ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            {availableClasses.length === 0 ? (
              <option value="">No classes in this session</option>
            ) : null}
            {availableClasses.map((schoolClass) => (
              <option key={schoolClass.id} value={schoolClass.id}>
                {schoolClass.name}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.classId} />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${prefix}-subject`}>Subject</Label>
          <select
            id={`${prefix}-subject`}
            name="subjectId"
            defaultValue={schedule?.subjectId ?? ""}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.subjectId ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            <option value="">Select subject</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name} ({subject.code})
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.subjectId} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-date`}>Exam date</Label>
          <Input
            id={`${prefix}-date`}
            name="examDate"
            type="date"
            defaultValue={schedule?.examDate ?? ""}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.examDate ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.examDate} />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${prefix}-start-time`}>Start time (optional)</Label>
          <Input
            id={`${prefix}-start-time`}
            name="startTime"
            type="time"
            defaultValue={toExamTimeInputValue(schedule?.startTime)}
            disabled={pending}
            aria-invalid={state.fieldErrors?.startTime ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.startTime} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-duration`}>
            Duration in minutes (optional)
          </Label>
          <Input
            id={`${prefix}-duration`}
            name="durationMinutes"
            type="number"
            min={1}
            max={1440}
            step={1}
            defaultValue={schedule?.durationMinutes ?? ""}
            placeholder="90"
            disabled={pending}
            aria-invalid={state.fieldErrors?.durationMinutes ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.durationMinutes} />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${prefix}-room`}>Room (optional)</Label>
          <Input
            id={`${prefix}-room`}
            name="room"
            defaultValue={schedule?.room ?? ""}
            placeholder="Hall A"
            disabled={pending}
            aria-invalid={state.fieldErrors?.room ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.room} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-max-marks`}>Maximum marks</Label>
          <Input
            id={`${prefix}-max-marks`}
            name="maxMarks"
            type="number"
            min={1}
            max={10000}
            step={1}
            defaultValue={schedule?.maxMarks ?? 100}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.maxMarks ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.maxMarks} />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${prefix}-passing-marks`}>Passing marks</Label>
          <Input
            id={`${prefix}-passing-marks`}
            name="passingMarks"
            type="number"
            min={0}
            max={10000}
            step={1}
            defaultValue={schedule?.passingMarks ?? 33}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.passingMarks ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.passingMarks} />
        </div>
      </div>
    </>
  );
}

function uniqueOptions<T extends { value: string; label: string }>(
  options: T[],
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const option of options) {
    if (seen.has(option.value)) {
      continue;
    }

    seen.add(option.value);
    result.push(option);
  }

  return result;
}

export function ExamsManager({
  exams,
  schedules,
  sessions,
  classes,
  subjects,
  canManage,
}: {
  exams: ExamListRow[];
  schedules: ExamScheduleRow[];
  sessions: ExamSessionOption[];
  classes: ExamClassOption[];
  subjects: ExamSubjectOption[];
  canManage: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [activeView, setActiveView] = useState<"exams" | "schedules">("exams");
  const editableExams = exams.filter((exam) => exam.status !== "published");
  const canAddSchedule =
    editableExams.length > 0 && classes.length > 0 && subjects.length > 0;

  function handleViewChange(view: "exams" | "schedules") {
    if (view === activeView) {
      return;
    }

    setActiveView(view);
    router.replace(pathname, { scroll: false });
  }

  async function handleDeleteExam(id: string) {
    const result = await deleteExamAction(id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  async function handleDeleteSchedule(id: string) {
    const result = await deleteExamScheduleAction(id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  const examColumns: Array<DataTableColumn<ExamListRow>> = [
    {
      id: "name",
      header: "Examination",
      cell: (row) => (
        <div className="space-y-0.5">
          <div className="font-medium">{row.name}</div>
          {row.description ? (
            <div className="max-w-xs truncate text-xs text-muted-foreground">
              {row.description}
            </div>
          ) : null}
        </div>
      ),
      sortValue: (row) => row.name,
    },
    {
      id: "session",
      header: "Academic session",
      cell: (row) => row.academicSessionName,
      sortValue: (row) => row.academicSessionName,
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "dates",
      header: "Dates",
      cell: (row) => formatExamDateRange(row.startDate, row.endDate),
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "schedules",
      header: "Schedules",
      cell: (row) => row.scheduleCount,
      sortValue: (row) => row.scheduleCount,
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getExamStatusBadgeVariant(row.status)}>
          {formatExamStatus(row.status)}
        </Badge>
      ),
      sortValue: (row) => row.status,
    },
  ];

  if (canManage) {
    examColumns.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) =>
        row.status === "published" ? (
          <span className="text-xs text-muted-foreground">Locked</span>
        ) : (
          <div className="flex items-center justify-end gap-1.5">
            <AcademicFormDialog
              trigger={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${row.name}`}
                >
                  <SquarePen aria-hidden="true" />
                </Button>
              }
              title="Edit examination"
              description="Update the examination name, session, dates, or status."
              submitLabel="Save changes"
              action={updateExamAction}
            >
              {(state, pending) => (
                <ExamFields
                  state={state}
                  pending={pending}
                  sessions={sessions}
                  exam={row}
                />
              )}
            </AcademicFormDialog>

            <ConfirmDialog
              trigger={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:text-destructive"
                  aria-label={`Delete ${row.name}`}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              }
              title={`Delete ${row.name}?`}
              description="Deleting an examination also removes its exam schedules and marks. This action cannot be undone."
              confirmLabel="Delete examination"
              onConfirm={() => handleDeleteExam(row.id)}
            />
          </div>
        ),
    });
  }

  const examStatusOptions = EXAM_STATUSES.map((status) => ({
    label: formatExamStatus(status),
    value: status,
  }));
  const examSessionOptions = uniqueOptions(
    exams.map((exam) => ({
      label: exam.academicSessionName,
      value: exam.academicSessionId,
    })),
  );
  const examFilters: Array<DataTableFilter<ExamListRow>> = [
    {
      key: "status",
      label: "Status",
      allLabel: "All statuses",
      options: examStatusOptions,
      getValue: (row) => row.status,
    },
    {
      key: "session",
      label: "Session",
      allLabel: "All sessions",
      options: examSessionOptions,
      getValue: (row) => row.academicSessionId,
    },
  ];

  const scheduleColumns: Array<DataTableColumn<ExamScheduleRow>> = [
    {
      id: "exam",
      header: "Examination",
      cell: (row) => (
        <div className="space-y-1">
          <div className="font-medium">{row.examName}</div>
          <Badge
            variant={getExamStatusBadgeVariant(row.examStatus)}
            className="font-normal"
          >
            {formatExamStatus(row.examStatus)}
          </Badge>
        </div>
      ),
      sortValue: (row) => row.examName,
    },
    {
      id: "date",
      header: "Exam date",
      cell: (row) => formatAcademicDate(row.examDate),
      sortValue: (row) => row.examDate,
    },
    {
      id: "time",
      header: "Time",
      cell: (row) =>
        formatExamTimeAndDuration(row.startTime, row.durationMinutes),
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "class",
      header: "Class",
      cell: (row) => row.className,
      sortValue: (row) => row.className,
    },
    {
      id: "subject",
      header: "Subject",
      cell: (row) => (
        <div className="space-y-0.5">
          <div>{row.subjectName}</div>
          <div className="text-xs text-muted-foreground">{row.subjectCode}</div>
        </div>
      ),
      sortValue: (row) => row.subjectName,
    },
    {
      id: "marks",
      header: "Max / pass",
      cell: (row) => `${row.maxMarks} / ${row.passingMarks}`,
      sortValue: (row) => row.maxMarks,
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "room",
      header: "Room",
      cell: (row) => row.room || "—",
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
  ];

  if (canManage) {
    scheduleColumns.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) =>
        row.examStatus === "published" ? (
          <span className="text-xs text-muted-foreground">Locked</span>
        ) : (
          <div className="flex items-center justify-end gap-1.5">
            <AcademicFormDialog
              trigger={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${row.examName} ${row.subjectName} schedule`}
                >
                  <SquarePen aria-hidden="true" />
                </Button>
              }
              title="Edit exam schedule"
              description="Update the examination, class, subject, date, time, room, or marks."
              submitLabel="Save changes"
              action={updateExamScheduleAction}
            >
              {(state, pending) => (
                <ExamScheduleFields
                  state={state}
                  pending={pending}
                  exams={editableExams}
                  classes={classes}
                  subjects={subjects}
                  schedule={row}
                />
              )}
            </AcademicFormDialog>

            <ConfirmDialog
              trigger={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:text-destructive"
                  aria-label={`Delete ${row.examName} ${row.subjectName} schedule`}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              }
              title={`Delete ${row.subjectName} schedule?`}
              description="This removes the scheduled exam slot and any marks recorded for it. This action cannot be undone."
              confirmLabel="Delete schedule"
              onConfirm={() => handleDeleteSchedule(row.id)}
            />
          </div>
        ),
    });
  }

  const scheduleExamOptions = uniqueOptions(
    schedules.map((schedule) => ({
      label: schedule.examName,
      value: schedule.examId,
    })),
  );
  const scheduleClassOptions = uniqueOptions(
    schedules.map((schedule) => ({
      label: schedule.className,
      value: schedule.classId,
    })),
  );
  const scheduleFilters: Array<DataTableFilter<ExamScheduleRow>> = [
    {
      key: "exam",
      label: "Examination",
      allLabel: "All examinations",
      options: scheduleExamOptions,
      getValue: (row) => row.examId,
    },
    {
      key: "class",
      label: "Class",
      allLabel: "All classes",
      options: scheduleClassOptions,
      getValue: (row) => row.classId,
    },
  ];

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Examination management views"
        className="inline-flex rounded-xl border border-slate-200 bg-white p-1"
      >
        <Button
          type="button"
          role="tab"
          aria-selected={activeView === "exams"}
          variant={activeView === "exams" ? "default" : "ghost"}
          size="sm"
          onClick={() => handleViewChange("exams")}
        >
          Examinations ({exams.length})
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeView === "schedules"}
          variant={activeView === "schedules" ? "default" : "ghost"}
          size="sm"
          onClick={() => handleViewChange("schedules")}
        >
          Exam schedules ({schedules.length})
        </Button>
      </div>

      {activeView === "exams" ? (
        <section role="tabpanel" aria-label="Examinations" className="space-y-3">
          <div>
            <h2 className="text-base font-semibold">Examinations</h2>
            <p className="text-sm text-muted-foreground">
              Create and manage the examinations for the active school.
            </p>
          </div>

          <DataTable
            caption="School examinations"
            columns={examColumns}
            data={exams}
            filters={examFilters}
            getRowId={(row) => row.id}
            getSearchValue={(row) =>
              [
                row.name,
                row.description ?? "",
                row.academicSessionName,
                formatExamStatus(row.status),
              ].join(" ")
            }
            searchLabel="Search examinations"
            searchPlaceholder="Search examinations or sessions..."
            toolbarActions={
              canManage ? (
                <AcademicFormDialog
                  trigger={
                    <Button
                      type="button"
                      size="sm"
                      disabled={sessions.length === 0}
                    >
                      <Plus aria-hidden="true" />
                      Add examination
                    </Button>
                  }
                  title="Add examination"
                  description="Create an examination inside an academic session."
                  submitLabel="Create examination"
                  action={createExamAction}
                >
                  {(state, pending) => (
                    <ExamFields
                      state={state}
                      pending={pending}
                      sessions={sessions}
                    />
                  )}
                </AcademicFormDialog>
              ) : null
            }
            emptyState={
              <EmptyState
                title="No examinations yet"
                description="Create an examination inside an academic session, then add exam schedules for classes and subjects."
              />
            }
          />
        </section>
      ) : (
        <section
          role="tabpanel"
          aria-label="Exam schedules"
          className="space-y-3"
        >
          <div>
            <h2 className="text-base font-semibold">Exam schedules</h2>
            <p className="text-sm text-muted-foreground">
              Schedule subjects for classes in each examination and set marks.
            </p>
          </div>

          <DataTable
            caption="Exam schedules"
            columns={scheduleColumns}
            data={schedules}
            filters={scheduleFilters}
            getRowId={(row) => row.id}
            getSearchValue={(row) =>
              [
                row.examName,
                row.className,
                row.subjectName,
                row.subjectCode,
                row.examDate,
                row.room ?? "",
                formatExamStatus(row.examStatus),
              ].join(" ")
            }
            searchLabel="Search exam schedules"
            searchPlaceholder="Search schedules, classes, or subjects..."
            toolbarActions={
              canManage ? (
                <AcademicFormDialog
                  trigger={
                    <Button type="button" size="sm" disabled={!canAddSchedule}>
                      <Plus aria-hidden="true" />
                      Add schedule
                    </Button>
                  }
                  title="Add exam schedule"
                  description="Schedule a subject for a class in an examination."
                  submitLabel="Add schedule"
                  action={createExamScheduleAction}
                >
                  {(state, pending) => (
                    <ExamScheduleFields
                      state={state}
                      pending={pending}
                      exams={editableExams}
                      classes={classes}
                      subjects={subjects}
                    />
                  )}
                </AcademicFormDialog>
              ) : null
            }
            emptyState={
              <EmptyState
                title="No exam schedules yet"
                description={
                  canManage
                    ? "Add a schedule to place a class subject on the examination timetable."
                    : "No schedules are available for your assigned classes yet."
                }
              />
            }
          />
        </section>
      )}
    </div>
  );
}
