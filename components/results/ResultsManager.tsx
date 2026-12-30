"use client";

import { Calculator, Loader2, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { formatMarksNumber } from "@/lib/marks/display";
import {
  formatExamResultStatus,
  getExamResultStatusBadgeVariant,
} from "@/lib/portal/display";
import {
  calculateResultsAction,
  publishResultsAction,
} from "@/lib/results/actions";
import {
  formatResultGrade,
  formatResultPercentage,
  formatResultPublicationStatus,
  getResultPublicationBadgeVariant,
} from "@/lib/results/display";
import type { ResultsStudentRow } from "@/lib/results/types";
import { formatSchoolDateTime } from "@/lib/schools/display";

type ResultsManagerProps = {
  examId: string;
  classId: string;
  sectionId: string;
  students: ResultsStudentRow[];
  canManage: boolean;
  hasPublishedResults: boolean;
};

export function ResultsManager({
  examId,
  classId,
  sectionId,
  students,
  canManage,
  hasPublishedResults,
}: ResultsManagerProps) {
  const router = useRouter();
  const [calculateState, calculateFormAction, calculatePending] =
    useActionState(calculateResultsAction, INITIAL_ACADEMIC_FORM_STATE);
  const [publishState, publishFormAction, publishPending] = useActionState(
    publishResultsAction,
    INITIAL_ACADEMIC_FORM_STATE,
  );

  useEffect(() => {
    if (calculateState.status === "success" && calculateState.message) {
      toast.success(calculateState.message);
      router.refresh();
      return;
    }

    if (calculateState.status === "error" && calculateState.message) {
      toast.error(calculateState.message);
    }
  }, [calculateState, router]);

  useEffect(() => {
    if (publishState.status === "success" && publishState.message) {
      toast.success(publishState.message);
      router.refresh();
      return;
    }

    if (publishState.status === "error" && publishState.message) {
      toast.error(publishState.message);
    }
  }, [publishState, router]);

  const pending = calculatePending || publishPending;
  const errorMessage =
    calculateState.status === "error"
      ? calculateState.message
      : publishState.status === "error"
        ? publishState.message
        : null;
  const successMessage =
    calculateState.status === "success"
      ? calculateState.message
      : publishState.status === "success"
        ? publishState.message
        : null;

  return (
    <div className="space-y-4">
      {errorMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}
      {successMessage ? (
        <p role="status" className="text-sm text-emerald-700">
          {successMessage}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[860px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th scope="col" className="px-4 py-3 font-medium">
                Student
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Obtained
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Total
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Percentage
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Grade
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Status
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Publication
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {students.map((student) => {
              const result = student.result;

              return (
                <tr key={student.id} className="bg-white">
                  <td className="px-4 py-3 align-top">
                    <p className="font-medium text-slate-900">
                      {student.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {student.admissionNumber}
                    </p>
                  </td>
                  <td className="px-4 py-3 align-top tabular-nums">
                    {result
                      ? formatMarksNumber(result.obtainedMarks)
                      : "—"}
                  </td>
                  <td className="px-4 py-3 align-top tabular-nums">
                    {result ? formatMarksNumber(result.totalMarks) : "—"}
                  </td>
                  <td className="px-4 py-3 align-top tabular-nums">
                    {result ? formatResultPercentage(result.percentage) : "—"}
                  </td>
                  <td className="px-4 py-3 align-top">
                    {result
                      ? formatResultGrade(result.grade, result.gradePoint)
                      : "—"}
                  </td>
                  <td className="px-4 py-3 align-top">
                    {result ? (
                      <Badge
                        variant={getExamResultStatusBadgeVariant(
                          result.status,
                        )}
                      >
                        {formatExamResultStatus(result.status)}
                      </Badge>
                    ) : (
                      <Badge variant="outline">Not calculated</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top">
                    {result ? (
                      <div className="space-y-1">
                        <Badge
                          variant={getResultPublicationBadgeVariant(
                            result.publicationStatus,
                          )}
                        >
                          {formatResultPublicationStatus(
                            result.publicationStatus,
                          )}
                        </Badge>
                        {result.publishedAt ? (
                          <p className="text-xs text-muted-foreground">
                            {formatSchoolDateTime(result.publishedAt)}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {canManage && !hasPublishedResults ? (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Calculate draft results from entered subject marks, review them,
            then publish to make them visible to students and parents.
            Published results and marks are locked for this class section.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <form action={calculateFormAction}>
              <input type="hidden" name="examId" value={examId} />
              <input type="hidden" name="classId" value={classId} />
              <input type="hidden" name="sectionId" value={sectionId} />
              <Button type="submit" variant="outline" disabled={pending}>
                {calculatePending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Calculator aria-hidden="true" />
                )}
                {calculatePending ? "Calculating..." : "Calculate drafts"}
              </Button>
            </form>
            <form action={publishFormAction}>
              <input type="hidden" name="examId" value={examId} />
              <input type="hidden" name="classId" value={classId} />
              <input type="hidden" name="sectionId" value={sectionId} />
              <Button type="submit" disabled={pending}>
                {publishPending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Send aria-hidden="true" />
                )}
                {publishPending ? "Publishing..." : "Publish results"}
              </Button>
            </form>
          </div>
        </div>
      ) : null}

      {hasPublishedResults ? (
        <p className="text-xs text-muted-foreground">
          Published results are locked. Marks and results for this class
          section can no longer be recalculated.
        </p>
      ) : null}
    </div>
  );
}
