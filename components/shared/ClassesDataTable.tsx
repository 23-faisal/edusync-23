"use client";

import { Badge } from "@/components/ui/badge";
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";

export type ClassTableRow = {
  id: string;
  name: string;
  academicSessionName: string;
  sessionIsActive: boolean;
  sectionCount: number;
  totalCapacity: number;
  isActive: boolean;
};

type ClassesDataTableProps = {
  classes: ClassTableRow[];
};

const PAGE_SIZE_OPTIONS = [5, 10, 20] as const;

export function ClassesDataTable({ classes }: ClassesDataTableProps) {
  const sessionOptions = Array.from(
    new Set(classes.map((item) => item.academicSessionName)),
  )
    .sort()
    .map((sessionName) => ({ label: sessionName, value: sessionName }));

  const columns: Array<DataTableColumn<ClassTableRow>> = [
    {
      id: "name",
      header: "Class",
      cell: (row) => <span className="font-medium">{row.name}</span>,
      sortValue: (row) => row.name,
    },
    {
      id: "session",
      header: "Academic session",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <span>{row.academicSessionName}</span>
          {row.sessionIsActive ? (
            <Badge variant="secondary">Current</Badge>
          ) : null}
        </div>
      ),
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
      id: "capacity",
      header: "Total capacity",
      cell: (row) => `${row.totalCapacity} students`,
      sortValue: (row) => row.totalCapacity,
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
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

  const filters: Array<DataTableFilter<ClassTableRow>> = [
    {
      key: "session",
      label: "Session",
      allLabel: "All sessions",
      options: sessionOptions,
      getValue: (row) => row.academicSessionName,
    },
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
      caption="School classes"
      columns={columns}
      data={classes}
      filters={filters}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [
          row.name,
          row.academicSessionName,
          row.isActive ? "active" : "inactive",
        ].join(" ")
      }
      searchLabel="Search classes"
      searchPlaceholder="Search classes or sessions..."
      pageSizeOptions={PAGE_SIZE_OPTIONS}
      defaultPageSize={5}
    />
  );
}
