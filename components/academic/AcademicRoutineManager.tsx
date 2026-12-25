"use client";

import { CalendarClock, Plus, SquarePen, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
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
import {
  createRoutineEntryAction,
  deleteRoutineEntryAction,
  updateRoutineEntryAction,
} from "@/lib/academic/actions";
import type { AcademicFormState } from "@/lib/academic/action-state";
import {
  WEEK_DAYS,
  WEEK_DAY_LABELS,
  formatDayLabel,
  formatTimeRange,
} from "@/lib/academic/display";
import {
  CONTROL_CLASS_NAME,
  type AcademicClassOption,
  type AcademicSectionOption,
  type AcademicSubjectOption,
  type AcademicTeacherOption,
} from "@/lib/academic/types";

export type RoutineTableRow = {
  id: string;
  classId: string;
  className: string;
  academicSessionName: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  teacherId: string | null;
  teacherName: string | null;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room: string | null;
};

type RoutineFieldsProps = {
  state: AcademicFormState;
  pending: boolean;
  classes: AcademicClassOption[];
  sections: AcademicSectionOption[];
  subjects: AcademicSubjectOption[];
  teachers: AcademicTeacherOption[];
  entry?: RoutineTableRow;
};

function RoutineFields({
  state,
  pending,
  classes,
  sections,
  subjects,
  teachers,
  entry,
}: RoutineFieldsProps) {
  const initialClassId = entry?.classId ?? classes[0]?.id ?? "";
  const [classId, setClassId] = useState(initialClassId);
  const [sectionId, setSectionId] = useState(
    entry?.sectionId ??
      sections.find((section) => section.classId === initialClassId)?.id ??
      "",
  );

  const classSections = sections.filter(
    (section) => section.classId === classId,
  );
  const effectiveSectionId = classSections.some(
    (section) => section.id === sectionId,
  )
    ? sectionId
    : (classSections[0]?.id ?? "");

  return (
    <>
      {entry ? <input type="hidden" name="id" value={entry.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="routine-day">Day</Label>
          <select
            id="routine-day"
            name="dayOfWeek"
            defaultValue={entry?.dayOfWeek ?? "monday"}
            disabled={pending}
            aria-invalid={state.fieldErrors?.dayOfWeek ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            {WEEK_DAYS.map((day) => (
              <option key={day} value={day}>
                {WEEK_DAY_LABELS[day]}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.dayOfWeek} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="routine-start">Start time</Label>
          <Input
            id="routine-start"
            name="startTime"
            type="time"
            defaultValue={entry?.startTime ?? "08:00"}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.startTime ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.startTime} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="routine-end">End time</Label>
          <Input
            id="routine-end"
            name="endTime"
            type="time"
            defaultValue={entry?.endTime ?? "09:00"}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.endTime ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.endTime} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="routine-class">Class</Label>
          <select
            id="routine-class"
            name="classId"
            value={classId}
            onChange={(event) => {
              const nextClassId = event.target.value;
              setClassId(nextClassId);
              setSectionId(
                sections.find(
                  (section) => section.classId === nextClassId,
                )?.id ?? "",
              );
            }}
            required
            disabled={pending || classes.length === 0}
            aria-invalid={state.fieldErrors?.classId ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            {classes.length === 0 ? (
              <option value="">No classes available</option>
            ) : null}
            {classes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} — {item.academicSessionName}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.classId} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="routine-section">Section</Label>
          <select
            id="routine-section"
            name="sectionId"
            value={effectiveSectionId}
            onChange={(event) => setSectionId(event.target.value)}
            required
            disabled={pending || classSections.length === 0}
            aria-invalid={state.fieldErrors?.sectionId ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            {classSections.length === 0 ? (
              <option value="">No sections for this class</option>
            ) : null}
            {classSections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.name}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.sectionId} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="routine-subject">Subject</Label>
          <select
            id="routine-subject"
            name="subjectId"
            defaultValue={entry?.subjectId ?? subjects[0]?.id ?? ""}
            required
            disabled={pending || subjects.length === 0}
            aria-invalid={state.fieldErrors?.subjectId ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            {subjects.length === 0 ? (
              <option value="">No subjects available</option>
            ) : null}
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name} ({subject.code})
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.subjectId} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="routine-teacher">Teacher (optional)</Label>
          <select
            id="routine-teacher"
            name="teacherId"
            defaultValue={entry?.teacherId ?? ""}
            disabled={pending}
            aria-invalid={state.fieldErrors?.teacherId ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            <option value="">Unassigned</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name} ({teacher.email})
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.teacherId} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="routine-room">Room (optional)</Label>
        <Input
          id="routine-room"
          name="room"
          defaultValue={entry?.room ?? ""}
          placeholder="Room 101"
          maxLength={60}
          disabled={pending}
          aria-invalid={state.fieldErrors?.room ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.room} />
      </div>

      <p className="text-xs text-muted-foreground">
        Lessons cannot overlap for the same class and section, or for the same
        teacher across classes.
      </p>
    </>
  );
}

export function AcademicRoutineManager({
  entries,
  classes,
  sections,
  subjects,
  teachers,
  canManage,
}: {
  entries: RoutineTableRow[];
  classes: AcademicClassOption[];
  sections: AcademicSectionOption[];
  subjects: AcademicSubjectOption[];
  teachers: AcademicTeacherOption[];
  canManage: boolean;
}) {
  const router = useRouter();

  const usableSections = sections.filter((section) =>
    classes.some((item) => item.id === section.classId),
  );
  const hasRequiredOptions =
    classes.length > 0 && usableSections.length > 0 && subjects.length > 0;

  async function handleDelete(id: string) {
    const result = await deleteRoutineEntryAction(id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  const columns: Array<DataTableColumn<RoutineTableRow>> = [
    {
      id: "day",
      header: "Day",
      cell: (row) => formatDayLabel(row.dayOfWeek),
      sortValue: (row) =>
        WEEK_DAYS.findIndex((day) => day === row.dayOfWeek),
    },
    {
      id: "time",
      header: "Time",
      cell: (row) => (
        <span className="tabular-nums">
          {formatTimeRange(row.startTime, row.endTime)}
        </span>
      ),
      sortValue: (row) => row.startTime,
    },
    {
      id: "subject",
      header: "Subject",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-medium">{row.subjectName}</span>
          <Badge variant="outline">{row.subjectCode}</Badge>
        </div>
      ),
      sortValue: (row) => row.subjectName,
    },
    {
      id: "class",
      header: "Class",
      cell: (row) => row.className,
      sortValue: (row) => row.className,
    },
    {
      id: "section",
      header: "Section",
      cell: (row) => <Badge variant="outline">{row.sectionName}</Badge>,
      sortValue: (row) => row.sectionName,
    },
    {
      id: "teacher",
      header: "Teacher",
      cell: (row) => row.teacherName ?? "Unassigned",
      sortValue: (row) => row.teacherName ?? "",
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "room",
      header: "Room",
      cell: (row) => row.room || "—",
      sortValue: (row) => row.room ?? "",
      className: "hidden xl:table-cell",
      headerClassName: "hidden xl:table-cell",
    },
  ];

  if (canManage) {
    columns.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <AcademicFormDialog
            trigger={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit ${row.subjectName} on ${formatDayLabel(row.dayOfWeek)} at ${row.startTime}`}
              >
                <SquarePen aria-hidden="true" />
              </Button>
            }
            title="Edit routine lesson"
            description="Update the schedule, class, subject, or teacher for this lesson."
            submitLabel="Save changes"
            action={updateRoutineEntryAction}
          >
            {(state, pending) => (
              <RoutineFields
                state={state}
                pending={pending}
                classes={classes}
                sections={usableSections}
                subjects={subjects}
                teachers={teachers}
                entry={row}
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
                aria-label={`Remove ${row.subjectName} on ${formatDayLabel(row.dayOfWeek)} at ${row.startTime}`}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            }
            title="Remove routine lesson?"
            description={`This removes ${row.subjectName} for ${row.className} — ${row.sectionName} on ${formatDayLabel(row.dayOfWeek)} from ${formatTimeRange(row.startTime, row.endTime)}.`}
            confirmLabel="Remove lesson"
            onConfirm={() => handleDelete(row.id)}
          />
        </div>
      ),
    });
  }

  const filters: Array<DataTableFilter<RoutineTableRow>> = [
    {
      key: "day",
      label: "Day",
      allLabel: "All days",
      options: WEEK_DAYS.map((day) => ({
        label: WEEK_DAY_LABELS[day],
        value: day,
      })),
      getValue: (row) => row.dayOfWeek,
    },
    {
      key: "class",
      label: "Class",
      allLabel: "All classes",
      options: classes.map((item) => ({
        label: `${item.name} — ${item.academicSessionName}`,
        value: item.id,
      })),
      getValue: (row) => row.classId,
    },
  ];

  return (
    <div className="space-y-4">
      {!hasRequiredOptions && canManage ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Add at least one class, section, and subject before scheduling
          routine lessons.
        </div>
      ) : null}

      <DataTable
        caption="Class routine"
        columns={columns}
        data={entries}
        filters={filters}
        getRowId={(row) => row.id}
        getSearchValue={(row) =>
          [
            row.subjectName,
            row.subjectCode,
            row.className,
            row.sectionName,
            row.teacherName ?? "unassigned",
            row.room ?? "",
            row.dayOfWeek,
            row.academicSessionName,
          ].join(" ")
        }
        searchLabel="Search routine lessons"
        searchPlaceholder="Search subjects, teachers, classes, or rooms..."
        toolbarActions={
          canManage ? (
            <AcademicFormDialog
              trigger={
                <Button type="button" size="sm" disabled={!hasRequiredOptions}>
                  <Plus aria-hidden="true" />
                  Add lesson
                </Button>
              }
              title="Add routine lesson"
              description="Schedule a subject lesson for a class and section. Conflicts for the class, section, or teacher are blocked."
              submitLabel="Add lesson"
              action={createRoutineEntryAction}
            >
              {(state, pending) => (
                <RoutineFields
                  state={state}
                  pending={pending}
                  classes={classes}
                  sections={usableSections}
                  subjects={subjects}
                  teachers={teachers}
                />
              )}
            </AcademicFormDialog>
          ) : null
        }
        emptyState={
          <EmptyState
            icon={<CalendarClock aria-hidden="true" />}
            title="No routine lessons yet"
            description="Build the class timetable by scheduling subject lessons for each class and section."
          />
        }
      />
    </div>
  );
}
