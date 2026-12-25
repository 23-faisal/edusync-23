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
import { updateTeacherStatusAction } from "@/lib/teachers/actions";
import {
  TEACHER_STATUS_OPTIONS,
  formatTeacherStatus,
  getTeacherStatusBadgeVariant,
} from "@/lib/teachers/display";
import type { TeacherStatus } from "@/lib/teachers/validation";

const STATUS_CHANGE_DESCRIPTIONS: Record<TeacherStatus, string> = {
  active:
    "This reactivates the teacher's account so they can sign in and access the teacher portal again.",
  inactive:
    "This marks the teacher inactive and deactivates their account so they cannot sign in.",
  on_leave:
    "This records the teacher as on leave and deactivates their account until they are marked active again.",
};

export function TeacherStatusPanel({
  teacherId,
  teacherName,
  currentStatus,
  canManage,
}: {
  teacherId: string;
  teacherName: string;
  currentStatus: string;
  canManage: boolean;
}) {
  const router = useRouter();

  async function handleStatusChange(nextStatus: TeacherStatus) {
    const result = await updateTeacherStatusAction(teacherId, nextStatus);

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
        <CardTitle className="text-base">Employment status</CardTitle>
        <CardDescription>
          Control whether this teacher is active, inactive, or on leave.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <span className="text-sm text-muted-foreground">Current status</span>
          <Badge variant={getTeacherStatusBadgeVariant(currentStatus)}>
            {formatTeacherStatus(currentStatus)}
          </Badge>
        </div>

        {canManage ? (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Change status
            </p>
            <div className="grid gap-2">
              {TEACHER_STATUS_OPTIONS.filter(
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
                  title={`Mark ${teacherName} as ${option.label.toLowerCase()}?`}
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
            Only administrators can change a teacher&apos;s employment status.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
