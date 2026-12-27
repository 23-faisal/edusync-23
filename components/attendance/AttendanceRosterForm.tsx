"use client";

import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

import { FieldError, ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import { markStudentAttendanceAction } from "@/lib/attendance/actions";
import {
  ATTENDANCE_STATUS_OPTIONS,
  formatAttendanceStatus,
  getAttendanceStatusBadgeVariant,
} from "@/lib/attendance/display";
import type { AttendanceStatusValue } from "@/lib/attendance/validation";

export type AttendanceRosterRow = {
  id: string;
  name: string;
  admissionNumber: string;
  attendance: {
    status: AttendanceStatusValue;
    remarks: string | null;
  } | null;
};

type AttendanceDraft = {
  status: AttendanceStatusValue;
  remarks: string;
};

type AttendanceRosterFormProps = {
  classId: string;
  sectionId: string;
  date: string;
  students: AttendanceRosterRow[];
  canEdit: boolean;
  canCorrect: boolean;
};

function buildInitialDrafts(
  students: AttendanceRosterRow[],
): Record<string, AttendanceDraft> {
  const initial: Record<string, AttendanceDraft> = {};

  for (const student of students) {
    initial[student.id] = {
      status: student.attendance?.status ?? "present",
      remarks: student.attendance?.remarks ?? "",
    };
  }

  return initial;
}

export function AttendanceRosterForm({
  classId,
  sectionId,
  date,
  students,
  canEdit,
  canCorrect,
}: AttendanceRosterFormProps) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    markStudentAttendanceAction,
    INITIAL_ACADEMIC_FORM_STATE,
  );
  const [drafts, setDrafts] = useState<Record<string, AttendanceDraft>>(() =>
    buildInitialDrafts(students),
  );

  useEffect(() => {
    if (state.status === "success" && state.message) {
      toast.success(state.message);
      router.refresh();
      return;
    }

    if (state.status === "error" && state.message) {
      toast.error(state.message);
    }
  }, [state, router]);

  function isRowEditable(student: AttendanceRosterRow): boolean {
    return canEdit && (canCorrect || !student.attendance);
  }

  function updateDraft(
    studentId: string,
    patch: Partial<AttendanceDraft>,
  ): void {
    setDrafts((current) => {
      const existing = current[studentId] ?? {
        status: "present" as const,
        remarks: "",
      };

      return {
        ...current,
        [studentId]: {
          ...existing,
          ...patch,
        },
      };
    });
  }

  const editableCount = students.filter(isRowEditable).length;
  const hasSavedAttendance = students.some(
    (student) => student.attendance !== null,
  );
  const entries = JSON.stringify(
    students.filter(isRowEditable).map((student) => {
      const draft = drafts[student.id] ?? {
        status: "present" as const,
        remarks: "",
      };

      return {
        studentId: student.id,
        status: draft.status,
        remarks: draft.remarks.trim() || null,
      };
    }),
  );

  const notice = canEdit
    ? !canCorrect && hasSavedAttendance
      ? editableCount === 0
        ? "Attendance for this class and date has already been recorded. Only an administrator can correct existing attendance."
        : "Some students already have recorded attendance for this date. Existing entries are read-only; you can still mark the remaining students."
      : canCorrect && hasSavedAttendance
        ? "Attendance for this date has already been recorded. Saving changes will update existing entries and create an audit record for each change."
        : null
    : null;

  const table = (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th scope="col" className="px-4 py-3 font-medium">
              Student
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Status
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Remarks
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {students.map((student) => {
            const rowEditable = isRowEditable(student);
            const draft = drafts[student.id] ?? {
              status: "present" as const,
              remarks: "",
            };

            return (
              <tr
                key={student.id}
                className={rowEditable ? "bg-white" : "bg-slate-50/60"}
              >
                <td className="px-4 py-3 align-top">
                  <p className="font-medium text-slate-900">{student.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {student.admissionNumber}
                    {student.attendance && canEdit
                      ? " · Previously saved"
                      : ""}
                  </p>
                </td>
                <td className="px-4 py-3 align-top">
                  {rowEditable ? (
                    <select
                      aria-label={`Attendance status for ${student.name}`}
                      value={draft.status}
                      disabled={pending}
                      onChange={(event) =>
                        updateDraft(student.id, {
                          status: event.target.value as AttendanceStatusValue,
                        })
                      }
                      className={CONTROL_CLASS_NAME}
                    >
                      {ATTENDANCE_STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : student.attendance ? (
                    <Badge
                      variant={getAttendanceStatusBadgeVariant(
                        student.attendance.status,
                      )}
                    >
                      {formatAttendanceStatus(student.attendance.status)}
                    </Badge>
                  ) : (
                    <Badge variant="outline">Not recorded</Badge>
                  )}
                </td>
                <td className="px-4 py-3 align-top">
                  {rowEditable ? (
                    <Input
                      aria-label={`Remarks for ${student.name}`}
                      value={draft.remarks}
                      maxLength={300}
                      disabled={pending}
                      placeholder="Optional note"
                      onChange={(event) =>
                        updateDraft(student.id, {
                          remarks: event.target.value,
                        })
                      }
                    />
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      {student.attendance?.remarks || "—"}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const feedback =
    state.status === "error" && state.message ? (
      <p role="alert" className="text-sm text-destructive">
        {state.message}
      </p>
    ) : state.status === "success" && state.message ? (
      <p role="status" className="text-sm text-emerald-700">
        {state.message}
      </p>
    ) : null;

  if (!canEdit || editableCount === 0) {
    return (
      <div className="space-y-4">
        {notice ? <ReadOnlyNotice message={notice} /> : null}
        {feedback}
        {table}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="sectionId" value={sectionId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="entries" value={entries} />

      {notice ? <ReadOnlyNotice message={notice} /> : null}
      {feedback}
      <FieldError
        message={
          state.fieldErrors?.entries ??
          state.fieldErrors?.date ??
          state.fieldErrors?.form
        }
      />

      {table}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {canCorrect
            ? "New and changed entries are saved with an audit record."
            : `${editableCount} of ${students.length} students can be marked.`}
        </p>
        <Button type="submit" disabled={pending}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Save aria-hidden="true" />
          )}
          {pending ? "Saving..." : "Save attendance"}
        </Button>
      </div>
    </form>
  );
}
