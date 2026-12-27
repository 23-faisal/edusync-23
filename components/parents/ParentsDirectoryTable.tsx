"use client";

import { Users2 } from "lucide-react";

import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";

export type ParentDirectoryRow = {
  id: string;
  name: string;
  username: string | null;
  email: string;
  userIsActive: boolean;
  phone: string | null;
  occupation: string | null;
  address: string | null;
  children: Array<{
    id: string;
    name: string;
    admissionNumber: string;
    relationship: string;
    isPrimary: boolean;
  }>;
};

const ACCOUNT_STATUS_OPTIONS = [
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
] as const;

function getAccountStatus(row: ParentDirectoryRow): "active" | "inactive" {
  return row.userIsActive ? "active" : "inactive";
}

function formatAccountStatus(row: ParentDirectoryRow): string {
  return row.userIsActive ? "Active" : "Inactive";
}

export function ParentsDirectoryTable({
  parents,
}: {
  parents: ParentDirectoryRow[];
}) {
  const columns: Array<DataTableColumn<ParentDirectoryRow>> = [
    {
      id: "name",
      header: "Parent",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.name}</p>
          <p className="text-xs text-muted-foreground">{row.username}</p>
          <p className="text-xs text-muted-foreground">{row.email}</p>
        </div>
      ),
      sortValue: (row) => row.name,
    },
    {
      id: "children",
      header: "Linked students",
      cell: (row) =>
        row.children.length > 0 ? (
          <div className="space-y-1">
            {row.children.map((child) => (
              <div key={child.id}>
                <p>{child.name}</p>
                <p className="text-xs text-muted-foreground">
                  {child.admissionNumber}
                  {child.isPrimary ? " · Primary" : ""}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <span className="text-muted-foreground">No linked students</span>
        ),
      sortValue: (row) =>
        row.children.map((child) => child.name).join(", "),
    },
    {
      id: "phone",
      header: "Phone",
      cell: (row) => row.phone ?? "—",
      sortValue: (row) => row.phone ?? "",
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "occupation",
      header: "Occupation",
      cell: (row) => row.occupation ?? "—",
      sortValue: (row) => row.occupation ?? "",
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "address",
      header: "Address",
      cell: (row) => row.address ?? "—",
      sortValue: (row) => row.address ?? "",
      className: "hidden xl:table-cell",
      headerClassName: "hidden xl:table-cell",
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={row.userIsActive ? "default" : "secondary"}>
          {formatAccountStatus(row)}
        </Badge>
      ),
      sortValue: (row) => getAccountStatus(row),
    },
  ];

  const filters: Array<DataTableFilter<ParentDirectoryRow>> = [
    {
      key: "status",
      label: "Status",
      allLabel: "All statuses",
      options: ACCOUNT_STATUS_OPTIONS.map((option) => ({
        label: option.label,
        value: option.value,
      })),
      getValue: (row) => getAccountStatus(row),
    },
    {
      key: "link",
      label: "Link status",
      allLabel: "Any link status",
      options: [
        { label: "Has linked students", value: "linked" },
        { label: "No linked students", value: "unlinked" },
      ],
      getValue: (row) => (row.children.length > 0 ? "linked" : "unlinked"),
    },
    {
      key: "primary",
      label: "Primary guardian",
      allLabel: "Any guardian role",
      options: [
        { label: "Primary guardian", value: "yes" },
        { label: "Not primary", value: "no" },
      ],
      getValue: (row) =>
        row.children.some((child) => child.isPrimary) ? "yes" : "no",
    },
  ];

  return (
    <DataTable
      caption="Parent directory"
      columns={columns}
      data={parents}
      filters={filters}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [
          row.name,
          row.username ?? "",
          row.email,
          row.phone ?? "",
          row.occupation ?? "",
          row.address ?? "",
          formatAccountStatus(row),
          ...row.children.flatMap((child) => [
            child.name,
            child.admissionNumber,
            child.relationship,
            child.isPrimary ? "primary" : "",
          ]),
        ].join(" ")
      }
      searchLabel="Search parents"
      searchPlaceholder="Search names, logins, phone numbers, or linked students..."
      pageSizeOptions={[5, 10, 20]}
      defaultPageSize={5}
      emptyState={
        <EmptyState
          icon={<Users2 aria-hidden="true" />}
          title="No parents yet"
          description="Parent profiles added to this school will appear here with their linked students and contact details."
        />
      }
    />
  );
}
