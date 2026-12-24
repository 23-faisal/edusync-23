"use client";

import { Badge } from "@/components/ui/badge";
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";

export type ClassTableRow = {
  id: number;
  name: string;
  capacity: number;
  grade: number;
  supervisor: string;
};

type ClassesDataTableProps = {
  classes: ClassTableRow[];
};

const PAGE_SIZE_OPTIONS = [5, 10, 20] as const;

export function ClassesDataTable({ classes }: ClassesDataTableProps) {
  const gradeOptions = Array.from(new Set(classes.map((item) => item.grade)))
    .sort((a, b) => a - b)
    .map((grade) => ({ label: `Grade ${grade}`, value: String(grade) }));

  const columns: Array<DataTableColumn<ClassTableRow>> = [
    {
      id: "name",
      header: "Class",
      cell: (row) => <span className="font-medium">{row.name}</span>,
      sortValue: (row) => row.name,
    },
    {
      id: "grade",
      header: "Grade",
      cell: (row) => <Badge variant="secondary">Grade {row.grade}</Badge>,
      sortValue: (row) => row.grade,
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "capacity",
      header: "Capacity",
      cell: (row) => `${row.capacity} students`,
      sortValue: (row) => row.capacity,
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "supervisor",
      header: "Supervisor",
      cell: (row) => row.supervisor,
      sortValue: (row) => row.supervisor,
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
  ];

  const filters: Array<DataTableFilter<ClassTableRow>> = [
    {
      key: "grade",
      label: "Grade",
      allLabel: "All grades",
      options: gradeOptions,
      getValue: (row) => String(row.grade),
    },
  ];

  return (
    <DataTable
      caption="School classes"
      columns={columns}
      data={classes}
      filters={filters}
      getRowId={(row) => `${row.id}-${row.name}`}
      getSearchValue={(row) =>
        [row.name, row.supervisor, `grade ${row.grade}`].join(" ")
      }
      searchLabel="Search classes"
      searchPlaceholder="Search classes or supervisors..."
      pageSizeOptions={PAGE_SIZE_OPTIONS}
      defaultPageSize={5}
    />
  );
}
