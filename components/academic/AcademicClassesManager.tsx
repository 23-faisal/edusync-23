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
import {
  createClassAction,
  deleteClassAction,
  updateClassAction,
} from "@/lib/academic/actions";
import type { AcademicFormState } from "@/lib/academic/action-state";

export type AcademicClassTableRow = {
  id: string;
  name: string;
  academicSessionId: string;
  academicSessionName: string;
  sectionCount: number;
  isActive: boolean;
};

export type AcademicSessionOption = {
  id: string;
  name: string;
  isActive: boolean;
};

type ClassFieldsProps = {
  state: AcademicFormState;
  pending: boolean;
  sessions: AcademicSessionOption[];
  schoolClass?: AcademicClassTableRow;
};

function ClassFields({
  state,
  pending,
  sessions,
  schoolClass,
}: ClassFieldsProps) {
  const selectId = schoolClass ? `class-session-${schoolClass.id}` : "class-session";
  const selectedSessionId =
    schoolClass?.academicSessionId ??
    sessions.find((session) => session.isActive)?.id ??
    sessions[0]?.id ??
    "";

  return (
    <>
      {schoolClass ? (
        <input type="hidden" name="id" value={schoolClass.id} />
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="class-name">Class name</Label>
        <Input
          id="class-name"
          name="name"
          defaultValue={schoolClass?.name ?? ""}
          placeholder="Grade 6"
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.name ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.name} />
      </div>

      <div className="space-y-2">
        <Label htmlFor={selectId}>Academic session</Label>
        <select
          id={selectId}
          name="academicSessionId"
          defaultValue={selectedSessionId}
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.academicSessionId ? true : undefined}
          className="h-9 w-full rounded-4xl border border-input bg-white px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive"
        >
          {sessions.length === 0 ? (
            <option value="">No academic sessions available</option>
          ) : null}
          {sessions.map((session) => (
            <option key={session.id} value={session.id}>
              {session.name}
              {session.isActive ? " (active)" : ""}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.academicSessionId} />
      </div>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={schoolClass?.isActive ?? true}
          disabled={pending}
          className="size-4 rounded border-slate-300 accent-primary"
        />
        Active class
      </label>
    </>
  );
}

export function AcademicClassesManager({
  classes,
  sessions,
  canManage,
}: {
  classes: AcademicClassTableRow[];
  sessions: AcademicSessionOption[];
  canManage: boolean;
}) {
  const router = useRouter();

  async function handleDelete(id: string) {
    const result = await deleteClassAction(id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  const columns: Array<DataTableColumn<AcademicClassTableRow>> = [
    {
      id: "name",
      header: "Class",
      cell: (row) => <span className="font-medium">{row.name}</span>,
      sortValue: (row) => row.name,
    },
    {
      id: "session",
      header: "Academic session",
      cell: (row) => row.academicSessionName,
      sortValue: (row) => row.academicSessionName,
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "sections",
      header: "Sections",
      cell: (row) => row.sectionCount,
      sortValue: (row) => row.sectionCount,
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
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
            title="Edit class"
            description="Update the class name, academic session, or active status."
            submitLabel="Save changes"
            action={updateClassAction}
          >
            {(state, pending) => (
              <ClassFields
                state={state}
                pending={pending}
                sessions={sessions}
                schoolClass={row}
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
            description="Deleting a class also removes its sections, assignments, and routine entries. This action cannot be undone."
            confirmLabel="Delete class"
            onConfirm={() => handleDelete(row.id)}
          />
        </div>
      ),
    });
  }

  const filters: Array<DataTableFilter<AcademicClassTableRow>> = [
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
    {
      key: "session",
      label: "Session",
      allLabel: "All sessions",
      options: sessions.map((session) => ({
        label: session.name,
        value: session.id,
      })),
      getValue: (row) => row.academicSessionId,
    },
  ];

  return (
    <DataTable
      caption="School classes"
      columns={columns}
      data={classes}
      filters={filters}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [row.name, row.academicSessionName, row.isActive ? "active" : "inactive"].join(
          " ",
        )
      }
      searchLabel="Search classes"
      searchPlaceholder="Search classes or sessions..."
      toolbarActions={
        canManage ? (
          <AcademicFormDialog
            trigger={
              <Button type="button" size="sm" disabled={sessions.length === 0}>
                <Plus aria-hidden="true" />
                Add class
              </Button>
            }
            title="Add class"
            description="Create a class inside an academic session."
            submitLabel="Create class"
            action={createClassAction}
          >
            {(state, pending) => (
              <ClassFields
                state={state}
                pending={pending}
                sessions={sessions}
              />
            )}
          </AcademicFormDialog>
        ) : null
      }
      emptyState={
        <EmptyState
          title="No classes yet"
          description="Add a class to an academic session before creating sections and assignments."
        />
      }
    />
  );
}
