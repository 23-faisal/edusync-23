"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { updateStudentStatusAction } from "@/lib/students/actions";
import {
  STUDENT_STATUS_OPTIONS,
  formatStudentStatus,
  getStudentStatusBadgeVariant,
} from "@/lib/students/display";
import type { StudentStatus } from "@/lib/students/validation";

const STATUS_CHANGE_DESCRIPTIONS: Record<StudentStatus, string> = {
  active:
    "This reactivates the student's account so they can sign in and access the student portal again.",
  inactive:
    "This marks the student inactive and deactivates their account so they cannot sign in.",
  graduated:
    "This records the student as graduated and deactivates their account.",
  transferred:
    "This records the student as transferred and deactivates their account.",
};

export function StudentStatusPanel({
  studentId,
  studentName,
  currentStatus,
  canManage,
}: {
  studentId: string;
  studentName: string;
  currentStatus: string;
  canManage: boolean;
}) {
  const router = useRouter();

  async function handleStatusChange(nextStatus: StudentStatus) {
    const result = await updateStudentStatusAction(studentId, nextStatus);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  return (
    <Card className="bg-white">
      <CardHeader>
        <CardTitle className="text-base">Enrollment status</CardTitle>
        <CardDescription>
          Control whether this student is active, inactive, graduated, or
          transferred.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <span className="text-sm text-muted-foreground">Current status</span>
          <Badge variant={getStudentStatusBadgeVariant(currentStatus)}>
            {formatStudentStatus(currentStatus)}
          </Badge>
        </div>

        {canManage ? (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Change status
            </p>
            <div className="grid gap-2">
              {STUDENT_STATUS_OPTIONS.filter(
                (option) => option.value !== currentStatus,
              ).map((option) => (
                <ConfirmDialog
                  key={option.value}
                  trigger={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full justify-center"
                    >
                      Mark as {option.label.toLowerCase()}
                    </Button>
                  }
                  title={`Mark ${studentName} as ${option.label.toLowerCase()}?`}
                  description={STATUS_CHANGE_DESCRIPTIONS[option.value]}
                  confirmLabel={`Mark ${option.label}`}
                  confirmVariant={
                    option.value === "active" ? "default" : "destructive"
                  }
                  onConfirm={() => handleStatusChange(option.value)}
                />
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Status changes are recorded in the audit log.
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Only administrators can change a student&apos;s enrollment status.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
