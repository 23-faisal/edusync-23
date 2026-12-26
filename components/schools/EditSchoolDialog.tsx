"use client";

import { SquarePen } from "lucide-react";

import {
  SchoolFormFields,
  type SchoolFormValues,
} from "@/components/schools/SchoolFormFields";
import { FormDialog } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";
import { updateSchoolAction } from "@/lib/schools/management-actions";

export function EditSchoolDialog({
  school,
  compact = false,
}: {
  school: SchoolFormValues & { id: string };
  compact?: boolean;
}) {
  return (
    <FormDialog
      trigger={
        compact ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Edit ${school.name}`}
          >
            <SquarePen aria-hidden="true" />
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm">
            <SquarePen aria-hidden="true" />
            Edit school
          </Button>
        )
      }
      title={`Edit ${school.name}`}
      description="Update the school's School ID, display name, and contact details."
      submitLabel="Save changes"
      action={updateSchoolAction}
    >
      {(state, pending) => (
        <SchoolFormFields state={state} pending={pending} school={school} />
      )}
    </FormDialog>
  );
}
