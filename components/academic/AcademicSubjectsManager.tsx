"use client";

import { Plus, SquarePen, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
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
import {
  createSubjectAction,
  deleteSubjectAction,
  updateSubjectAction,
} from "@/lib/academic/actions";
import type { AcademicFormState } from "@/lib/academic/action-state";

export type AcademicSubjectTableRow = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  assignmentCount: number;
};

type SubjectFieldsProps = {
  state: AcademicFormState;
  pending: boolean;
  subject?: AcademicSubjectTableRow;
};

function SubjectFields({ state, pending, subject }: SubjectFieldsProps) {
  return (
    <>
      {subject ? <input type="hidden" name="id" value={subject.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
        <div className="space-y-2">
          <Label htmlFor="subject-name">Subject name</Label>
          <Input
            id="subject-name"
            name="name"
            defaultValue={subject?.name ?? ""}
            placeholder="Mathematics"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.name ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.name} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="subject-code">Code</Label>
          <Input
            id="subject-code"
            name="code"
            defaultValue={subject?.code ?? ""}
            placeholder="MATH"
            required
            disabled={pending}
            className="uppercase"
            aria-invalid={state.fieldErrors?.code ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.code} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="subject-description">Description (optional)</Label>
        <Textarea
          id="subject-description"
          name="description"
          defaultValue={subject?.description ?? ""}
          placeholder="Short description of the subject."
          rows={3}
          disabled={pending}
          aria-invalid={state.fieldErrors?.description ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.description} />
      </div>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={subject?.isActive ?? true}
          disabled={pending}
          className="size-4 rounded border-slate-300 accent-primary"
        />
        Active subject
      </label>
    </>
  );
}

export function AcademicSubjectsManager({
  subjects,
  canManage,
}: {
  subjects: AcademicSubjectTableRow[];
  canManage: boolean;
}) {
  const router = useRouter();

  async function handleDelete(id: string) {
    const result = await deleteSubjectAction(id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  const columns: Array<DataTableColumn<AcademicSubjectTableRow>> = [
    {
      id: "name",
      header: "Subject",
      cell: (row) => <span className="font-medium">{row.name}</span>,
      sortValue: (row) => row.name,
    },
    {
      id: "code",
      header: "Code",
      cell: (row) => <Badge variant="outline">{row.code}</Badge>,
      sortValue: (row) => row.code,
    },
    {
      id: "description",
      header: "Description",
      cell: (row) => row.description || "—",
      className: "hidden max-w-xs truncate lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "assignments",
      header: "Assignments",
      cell: (row) => row.assignmentCount,
      sortValue: (row) => row.assignmentCount,
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={row.isActive ? "default" : "secondary"}>
          {row.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
      sortValue: (row) => (row.isActive ? 1 : 0),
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
                aria-label={`Edit ${row.name}`}
              >
                <SquarePen aria-hidden="true" />
              </Button>
            }
            title="Edit subject"
            description="Update the subject name, code, description, or active status."
            submitLabel="Save changes"
            action={updateSubjectAction}
          >
            {(state, pending) => (
              <SubjectFields
                state={state}
                pending={pending}
                subject={row}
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
            description="Deleting a subject also removes its teacher assignments and routine lessons. This action cannot be undone."
            confirmLabel="Delete subject"
            onConfirm={() => handleDelete(row.id)}
          />
        </div>
      ),
    });
  }

  const filters: Array<DataTableFilter<AcademicSubjectTableRow>> = [
    {
      key: "status",
      label: "Status",
      allLabel: "All statuses",
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
      ],
      getValue: (row) => (row.isActive ? "active" : "inactive"),
    },
  ];

  return (
    <DataTable
      caption="School subjects"
      columns={columns}
      data={subjects}
      filters={filters}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [
          row.name,
          row.code,
          row.description ?? "",
          row.isActive ? "active" : "inactive",
        ].join(" ")
      }
      searchLabel="Search subjects"
      searchPlaceholder="Search subjects or codes..."
      toolbarActions={
        canManage ? (
          <AcademicFormDialog
            trigger={
              <Button type="button" size="sm">
                <Plus aria-hidden="true" />
                Add subject
              </Button>
            }
            title="Add subject"
            description="Create a subject that can be assigned to teachers and class routines."
            submitLabel="Create subject"
            action={createSubjectAction}
          >
            {(state, pending) => (
              <SubjectFields state={state} pending={pending} />
            )}
          </AcademicFormDialog>
        ) : null
      }
      emptyState={
        <EmptyState
          title="No subjects yet"
          description="Add subjects so they can be assigned to teachers and scheduled in class routines."
        />
      }
    />
  );
}
