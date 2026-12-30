"use client";

import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

import { FieldError } from "@/components/academic/FormHelpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { saveMarksAction } from "@/lib/marks/actions";
import {
  countEnteredMarks,
  formatMarksScore,
} from "@/lib/marks/display";
import type { MarksRosterStudent } from "@/lib/marks/types";
import { MARKS_REMARKS_MAX_LENGTH } from "@/lib/marks/validation";

type MarksDraft = {
  marksObtained: string;
  isAbsent: boolean;
  remarks: string;
};

type MarksEntryFormProps = {
  examScheduleId: string;
  sectionId: string;
  maxMarks: number;
  students: MarksRosterStudent[];
  canEdit: boolean;
};

function buildInitialDrafts(
  students: MarksRosterStudent[],
): Record<string, MarksDraft> {
  const initial: Record<string, MarksDraft> = {};

  for (const student of students) {
    initial[student.id] = {
      marksObtained:
        student.mark && !student.mark.isAbsent
          ? String(student.mark.marksObtained)
          : "",
      isAbsent: student.mark?.isAbsent ?? false,
      remarks: student.mark?.remarks ?? "",
    };
  }

  return initial;
}

function parseMarkValue(value: string): number | null {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function MarksEntryForm({
  examScheduleId,
  sectionId,
  maxMarks,
  students,
  canEdit,
}: MarksEntryFormProps) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    saveMarksAction,
    INITIAL_ACADEMIC_FORM_STATE,
  );
  const [drafts, setDrafts] = useState<Record<string, MarksDraft>>(() =>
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

  function updateDraft(
    studentId: string,
    patch: Partial<MarksDraft>,
  ): void {
    setDrafts((current) => {
      const existing = current[studentId] ?? {
        marksObtained: "",
        isAbsent: false,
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

  function toggleAbsent(studentId: string, isAbsent: boolean): void {
    updateDraft(studentId, {
      isAbsent,
      marksObtained: isAbsent
        ? ""
        : (drafts[studentId]?.marksObtained ?? ""),
    });
  }

  const enteredCount = countEnteredMarks(students);
  const entries = JSON.stringify(
    students.map((student) => {
      const draft = drafts[student.id] ?? {
        marksObtained: "",
        isAbsent: false,
        remarks: "",
      };

      return {
        studentId: student.id,
        isAbsent: draft.isAbsent,
        marksObtained: draft.isAbsent
          ? null
          : parseMarkValue(draft.marksObtained),
        remarks: draft.remarks.trim() || null,
      };
    }),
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

  const table = (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th scope="col" className="px-4 py-3 font-medium">
              Student
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Marks obtained
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Absent
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Remarks
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {students.map((student) => {
            const draft = drafts[student.id] ?? {
              marksObtained: "",
              isAbsent: false,
              remarks: "",
            };

            return (
              <tr
                key={student.id}
                className={canEdit ? "bg-white" : "bg-slate-50/60"}
              >
                <td className="px-4 py-3 align-top">
                  <p className="font-medium text-slate-900">
                    {student.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {student.admissionNumber}
                    {student.mark && canEdit ? " · Previously saved" : ""}
                  </p>
                </td>
                <td className="px-4 py-3 align-top">
                  {canEdit ? (
                    <div className="space-y-1">
                      <Input
                        aria-label={`Marks for ${student.name}`}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={maxMarks}
                        step="any"
                        value={draft.marksObtained}
                        disabled={pending || draft.isAbsent}
                        placeholder={draft.isAbsent ? "Absent" : "0"}
                        onChange={(event) =>
                          updateDraft(student.id, {
                            marksObtained: event.target.value,
                          })
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Out of {maxMarks}
                      </p>
                    </div>
                  ) : student.mark ? (
                    <Badge
                      variant={
                        student.mark.isAbsent ? "destructive" : "default"
                      }
                    >
                      {formatMarksScore(
                        student.mark.marksObtained,
                        student.mark.isAbsent,
                        maxMarks,
                      )}
                    </Badge>
                  ) : (
                    <Badge variant="outline">Not entered</Badge>
                  )}
                </td>
                <td className="px-4 py-3 align-top">
                  {canEdit ? (
                    <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        aria-label={`Mark ${student.name} absent`}
                        checked={draft.isAbsent}
                        disabled={pending}
                        onChange={(event) =>
                          toggleAbsent(student.id, event.target.checked)
                        }
                        className="size-4 rounded border-slate-300"
                      />
                      <span>Absent</span>
                    </label>
                  ) : student.mark?.isAbsent ? (
                    <span className="text-sm text-destructive">Absent</span>
                  ) : (
                    <span className="text-sm text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-4 py-3 align-top">
                  {canEdit ? (
                    <Input
                      aria-label={`Remarks for ${student.name}`}
                      value={draft.remarks}
                      maxLength={MARKS_REMARKS_MAX_LENGTH}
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
                      {student.mark?.remarks || "—"}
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

  if (!canEdit) {
    return (
      <div className="space-y-4">
        {feedback}
        {table}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="examScheduleId" value={examScheduleId} />
      <input type="hidden" name="sectionId" value={sectionId} />
      <input type="hidden" name="entries" value={entries} />

      {feedback}
      <FieldError
        message={
          state.fieldErrors?.entries ??
          state.fieldErrors?.examScheduleId ??
          state.fieldErrors?.sectionId ??
          state.fieldErrors?.form
        }
      />

      {table}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {enteredCount} of {students.length}{" "}
          {students.length === 1 ? "student has" : "students have"} recorded
          marks. Blank rows are skipped; absent students are saved with 0
          marks. New and changed marks are recorded in the school history.
        </p>
        <Button type="submit" disabled={pending}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Save aria-hidden="true" />
          )}
          {pending ? "Saving..." : "Save marks"}
        </Button>
      </div>
    </form>
  );
}
