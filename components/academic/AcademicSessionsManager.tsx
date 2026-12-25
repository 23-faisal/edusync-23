"use client";

import { CircleSlash, Plus, Power, SquarePen, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { AcademicFormDialog } from "@/components/academic/AcademicFormDialog";
import { FieldError } from "@/components/academic/FormHelpers";
import { DirectActionButton } from "@/components/academic/RowActionButton";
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
  activateAcademicSessionAction,
  closeAcademicSessionAction,
  createAcademicSessionAction,
  deleteAcademicSessionAction,
  updateAcademicSessionAction,
} from "@/lib/academic/actions";
import { formatAcademicDate } from "@/lib/academic/display";

export type AcademicSessionTableRow = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
};

function SessionFields({
  state,
  pending,
  session,
}: {
  state: Parameters<Parameters<typeof AcademicFormDialog>[0]["children"]>[0];
  pending: boolean;
  session?: AcademicSessionTableRow;
}) {
  return (
    <>
      {session ? <input type="hidden" name="id" value={session.id} /> : null}

      <div className="space-y-2">
        <Label htmlFor="academic-session-name">Session name</Label>
        <Input
          id="academic-session-name"
          name="name"
          defaultValue={session?.name ?? ""}
          placeholder="2027-2028"
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.name ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.name} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="academic-session-start">Start date</Label>
          <Input
            id="academic-session-start"
            name="startDate"
            type="date"
            defaultValue={session?.startDate ?? ""}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.startDate ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.startDate} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="academic-session-end">End date</Label>
          <Input
            id="academic-session-end"
            name="endDate"
            type="date"
            defaultValue={session?.endDate ?? ""}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.endDate ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.endDate} />
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        New sessions start as closed. Use Activate to make a session the
        current active session.
      </p>
    </>
  );
}

export function AcademicSessionsManager({
  sessions,
  canManage,
}: {
  sessions: AcademicSessionTableRow[];
  canManage: boolean;
}) {
  const router = useRouter();

  async function handleDelete(id: string) {
    const result = await deleteAcademicSessionAction(id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  const columns: Array<DataTableColumn<AcademicSessionTableRow>> = [
    {
      id: "name",
      header: "Session",
      cell: (row) => <span className="font-medium">{row.name}</span>,
      sortValue: (row) => row.name,
    },
    {
      id: "startDate",
      header: "Start date",
      cell: (row) => formatAcademicDate(row.startDate),
      sortValue: (row) => row.startDate,
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "endDate",
      header: "End date",
      cell: (row) => formatAcademicDate(row.endDate),
      sortValue: (row) => row.endDate,
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={row.isActive ? "default" : "secondary"}>
          {row.isActive ? "Active" : "Closed"}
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
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {row.isActive ? (
            <DirectActionButton
              action={() => closeAcademicSessionAction(row.id)}
              variant="ghost"
              size="sm"
              pendingLabel="Closing..."
            >
              <CircleSlash aria-hidden="true" />
              Close
            </DirectActionButton>
          ) : (
            <DirectActionButton
              action={() => activateAcademicSessionAction(row.id)}
              variant="ghost"
              size="sm"
              pendingLabel="Activating..."
            >
              <Power aria-hidden="true" />
              Activate
            </DirectActionButton>
          )}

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
            title="Edit academic session"
            description="Update the session name or date range. Status changes are managed with Activate and Close."
            submitLabel="Save changes"
            action={updateAcademicSessionAction}
          >
            {(state, pending) => (
              <SessionFields
                state={state}
                pending={pending}
                session={row}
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
            description="This permanently deletes the academic session. Closed sessions with classes cannot be deleted."
            confirmLabel="Delete session"
            onConfirm={() => handleDelete(row.id)}
          />
        </div>
      ),
    });
  }

  const statusFilter: DataTableFilter<AcademicSessionTableRow> = {
    key: "status",
    label: "Status",
    allLabel: "All statuses",
    options: [
      { label: "Active", value: "active" },
      { label: "Closed", value: "closed" },
    ],
    getValue: (row) => (row.isActive ? "active" : "closed"),
  };

  return (
    <DataTable
      caption="Academic sessions"
      columns={columns}
      data={sessions}
      filters={[statusFilter]}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [row.name, row.startDate, row.endDate, row.isActive ? "active" : "closed"].join(" ")
      }
      searchLabel="Search academic sessions"
      searchPlaceholder="Search sessions..."
      toolbarActions={
        canManage ? (
          <AcademicFormDialog
            trigger={
              <Button type="button" size="sm">
                <Plus aria-hidden="true" />
                Add session
              </Button>
            }
            title="Add academic session"
            description="Create a new academic session with a unique name and date range."
            submitLabel="Create session"
            action={createAcademicSessionAction}
          >
            {(state, pending) => (
              <SessionFields state={state} pending={pending} />
            )}
          </AcademicFormDialog>
        ) : null
      }
      emptyState={
        <EmptyState
          title="No academic sessions yet"
          description="Create an academic session to start organizing classes, sections, and subjects."
        />
      }
    />
  );
}
