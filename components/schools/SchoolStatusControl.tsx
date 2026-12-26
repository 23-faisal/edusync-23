"use client";

import { Ban, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import type { SchoolStatus } from "@/lib/db/schema";
import { updateSchoolStatusAction } from "@/lib/schools/management-actions";

export function SchoolStatusControl({
  school,
  compact = false,
}: {
  school: { id: string; name: string; status: SchoolStatus };
  compact?: boolean;
}) {
  const router = useRouter();
  const isActive = school.status === "active";
  const nextStatus: "active" | "suspended" = isActive ? "suspended" : "active";

  async function handleStatusChange() {
    const result = await updateSchoolStatusAction(school.id, nextStatus);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  const actionLabel = isActive ? "Suspend school" : "Reactivate school";
  const icon = isActive ? (
    <Ban aria-hidden="true" />
  ) : (
    <RotateCcw aria-hidden="true" />
  );

  return (
    <ConfirmDialog
      trigger={
        compact ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={
              isActive ? "text-destructive hover:text-destructive" : undefined
            }
            aria-label={`${actionLabel}: ${school.name}`}
          >
            {icon}
          </Button>
        ) : (
          <Button
            type="button"
            variant={isActive ? "destructive" : "outline"}
            size="sm"
          >
            {icon}
            {actionLabel}
          </Button>
        )
      }
      title={
        isActive
          ? `Suspend ${school.name}?`
          : `Reactivate ${school.name}?`
      }
      description={
        isActive
          ? "Users of this school will not be able to sign in or access school records until the school is reactivated. Existing data is preserved."
          : "Users of this school will be able to sign in and access school records again."
      }
      confirmLabel={actionLabel}
      confirmVariant={isActive ? "destructive" : "default"}
      onConfirm={handleStatusChange}
    />
  );
}
