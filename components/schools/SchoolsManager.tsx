"use client";

import { Eye, Plus } from "lucide-react";
import Link from "next/link";

import { EditSchoolDialog } from "@/components/schools/EditSchoolDialog";
import { SchoolFormFields } from "@/components/schools/SchoolFormFields";
import { SchoolStatusControl } from "@/components/schools/SchoolStatusControl";
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { FormDialog } from "@/components/shared/FormDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  formatSchoolStatus,
  getSchoolStatusBadgeVariant,
} from "@/lib/schools/display";
import { createSchoolAction } from "@/lib/schools/management-actions";
import type { ManagedSchoolSummary } from "@/lib/schools/management-queries";

export function SchoolsManager({
  schools,
}: {
  schools: ManagedSchoolSummary[];
}) {
  const columns: Array<DataTableColumn<ManagedSchoolSummary>> = [
    {
      id: "school",
      header: "School",
      cell: (row) => (
        <div className="space-y-0.5">
          <Link
            href={`/super-admin/schools/${row.id}`}
            className="font-medium hover:underline"
          >
            {row.name}
          </Link>
          <p className="font-mono text-xs text-muted-foreground">{row.code}</p>
        </div>
      ),
      sortValue: (row) => row.name,
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getSchoolStatusBadgeVariant(row.status)}>
          {formatSchoolStatus(row.status)}
        </Badge>
      ),
      sortValue: (row) => row.status,
    },
    {
      id: "admins",
      header: "Admins",
      cell: (row) => row.adminCount,
      sortValue: (row) => row.adminCount,
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "accounts",
      header: "Accounts",
      cell: (row) => row.accountsCount,
      sortValue: (row) => row.accountsCount,
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "users",
      header: "Total users",
      cell: (row) => row.userCount,
      sortValue: (row) => row.userCount,
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            asChild
            variant="ghost"
            size="icon-sm"
            aria-label={`Manage ${row.name}`}
          >
            <Link href={`/super-admin/schools/${row.id}`}>
              <Eye aria-hidden="true" />
            </Link>
          </Button>
          <EditSchoolDialog school={row} compact />
          <SchoolStatusControl
            school={{
              id: row.id,
              name: row.name,
              status: row.status,
            }}
            compact
          />
        </div>
      ),
    },
  ];

  const statusFilter: DataTableFilter<ManagedSchoolSummary> = {
    key: "status",
    label: "Status",
    allLabel: "All statuses",
    options: [
      { label: "Active", value: "active" },
      { label: "Suspended", value: "suspended" },
      { label: "Archived", value: "archived" },
    ],
    getValue: (row) => row.status,
  };

  return (
    <DataTable
      caption="Schools"
      columns={columns}
      data={schools}
      filters={[statusFilter]}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [
          row.name,
          row.code,
          row.contactEmail ?? "",
          row.contactPhone ?? "",
          formatSchoolStatus(row.status),
        ].join(" ")
      }
      searchLabel="Search schools"
      searchPlaceholder="Search schools by name, School ID, or contact..."
      pageSizeOptions={[10, 20, 50]}
      toolbarActions={
        <FormDialog
          trigger={
            <Button type="button" size="sm">
              <Plus aria-hidden="true" />
              Add school
            </Button>
          }
          title="Create school"
          description="Add a school to the platform. After creating it, onboard its Administrator and Accounts users."
          submitLabel="Create school"
          action={createSchoolAction}
        >
          {(state, pending) => (
            <SchoolFormFields state={state} pending={pending} />
          )}
        </FormDialog>
      }
      emptyState={
        <EmptyState
          title="No schools yet"
          description="Create a school to start onboarding administrators and school users."
        />
      }
    />
  );
}
