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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createSectionAction,
  deleteSectionAction,
  updateSectionAction,
} from "@/lib/academic/actions";
import type { AcademicFormState } from "@/lib/academic/action-state";

export type AcademicSectionTableRow = {
  id: string;
  name: string;
  capacity: number | null;
  classId: string;
  className: string;
  academicSessionName: string;
};

export type AcademicClassOption = {
  id: string;
  name: string;
  academicSessionName: string;
};

type SectionFieldsProps = {
  state: AcademicFormState;
  pending: boolean;
  classes: AcademicClassOption[];
  section?: AcademicSectionTableRow;
};

function SectionFields({
  state,
  pending,
  classes,
  section,
}: SectionFieldsProps) {
  const selectId = section ? `section-class-${section.id}` : "section-class";
  const selectedClassId = section?.classId ?? classes[0]?.id ?? "";

  return (
    <>
      {section ? <input type="hidden" name="id" value={section.id} /> : null}

      <div className="space-y-2">
        <Label htmlFor={selectId}>Class</Label>
        <select
          id={selectId}
          name="classId"
          defaultValue={selectedClassId}
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.classId ? true : undefined}
          className="h-9 w-full rounded-4xl border border-input bg-white px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive"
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="section-name">Section name</Label>
          <Input
            id="section-name"
            name="name"
            defaultValue={section?.name ?? ""}
            placeholder="A"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.name ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.name} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="section-capacity">Capacity (optional)</Label>
          <Input
            id="section-capacity"
            name="capacity"
            type="number"
            min={1}
            max={1000}
            step={1}
            defaultValue={section?.capacity ?? ""}
            placeholder="40"
            disabled={pending}
            aria-invalid={state.fieldErrors?.capacity ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.capacity} />
        </div>
      </div>
    </>
  );
}

export function AcademicSectionsManager({
  sections,
  classes,
  canManage,
}: {
  sections: AcademicSectionTableRow[];
  classes: AcademicClassOption[];
  canManage: boolean;
}) {
  const router = useRouter();

  async function handleDelete(id: string) {
    const result = await deleteSectionAction(id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  const columns: Array<DataTableColumn<AcademicSectionTableRow>> = [
    {
      id: "name",
      header: "Section",
      cell: (row) => <span className="font-medium">{row.name}</span>,
      sortValue: (row) => row.name,
    },
    {
      id: "class",
      header: "Class",
      cell: (row) => row.className,
      sortValue: (row) => row.className,
    },
    {
      id: "session",
      header: "Academic session",
      cell: (row) => row.academicSessionName,
      sortValue: (row) => row.academicSessionName,
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "capacity",
      header: "Capacity",
      cell: (row) => (row.capacity ? `${row.capacity} students` : "—"),
      sortValue: (row) => row.capacity ?? 0,
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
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
                aria-label={`Edit ${row.className} section ${row.name}`}
              >
                <SquarePen aria-hidden="true" />
              </Button>
            }
            title="Edit section"
            description="Update the section name, capacity, or the class it belongs to."
            submitLabel="Save changes"
            action={updateSectionAction}
          >
            {(state, pending) => (
              <SectionFields
                state={state}
                pending={pending}
                classes={classes}
                section={row}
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
                aria-label={`Delete ${row.className} section ${row.name}`}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            }
            title={`Delete section ${row.name}?`}
            description="Deleting a section removes its assignments and routine entries and unassigns students from the section. This action cannot be undone."
            confirmLabel="Delete section"
            onConfirm={() => handleDelete(row.id)}
          />
        </div>
      ),
    });
  }

  const filters: Array<DataTableFilter<AcademicSectionTableRow>> = [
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
    <DataTable
      caption="Class sections"
      columns={columns}
      data={sections}
      filters={filters}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [row.name, row.className, row.academicSessionName, row.capacity ?? ""].join(
          " ",
        )
      }
      searchLabel="Search sections"
      searchPlaceholder="Search sections or classes..."
      toolbarActions={
        canManage ? (
          <AcademicFormDialog
            trigger={
              <Button type="button" size="sm" disabled={classes.length === 0}>
                <Plus aria-hidden="true" />
                Add section
              </Button>
            }
            title="Add section"
            description="Create a section inside a class, optionally setting its student capacity."
            submitLabel="Create section"
            action={createSectionAction}
          >
            {(state, pending) => (
              <SectionFields
                state={state}
                pending={pending}
                classes={classes}
              />
            )}
          </AcademicFormDialog>
        ) : null
      }
      emptyState={
        <EmptyState
          title="No sections yet"
          description="Add sections such as A and B to a class so students and teachers can be assigned."
        />
      }
    />
  );
}
