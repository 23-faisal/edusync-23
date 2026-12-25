"use client";

import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";
import { Badge } from "@/components/ui/badge";

export type SubjectListRow = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  assignmentCount: number;
};

export function SubjectsDataTable({ subjects }: { subjects: SubjectListRow[] }) {
  const columns: Array<DataTableColumn<SubjectListRow>> = [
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
      header: "Teachers",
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

  const filters: Array<DataTableFilter<SubjectListRow>> = [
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
      pageSizeOptions={[5, 10, 20]}
      defaultPageSize={5}
    />
  );
}
