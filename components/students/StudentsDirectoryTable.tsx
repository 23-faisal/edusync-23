"use client";

import { Eye, UserPlus } from "lucide-react";
import Link from "next/link";

import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatAcademicDate } from "@/lib/academic/display";
import {
  STUDENT_STATUS_OPTIONS,
  formatStudentStatus,
  getStudentStatusBadgeVariant,
} from "@/lib/students/display";

export type StudentDirectoryRow = {
  id: string;
  name: string;
  email: string;
  admissionNumber: string;
  classId: string | null;
  sectionId: string | null;
  className: string | null;
  sectionName: string | null;
  academicSessionName: string | null;
  admissionDate: string;
  status: string;
};

export function StudentsDirectoryTable({
  students,
  classes,
  sections,
  canViewProfiles,
}: {
  students: StudentDirectoryRow[];
  classes: Array<{ id: string; name: string; academicSessionName: string }>;
  sections: Array<{ id: string; classId: string; name: string; className: string }>;
  canViewProfiles: boolean;
}) {
  const columns: Array<DataTableColumn<StudentDirectoryRow>> = [
    {
      id: "name",
      header: "Student",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.name}</p>
          <p className="text-xs text-muted-foreground">{row.email}</p>
        </div>
      ),
      sortValue: (row) => row.name,
    },
    {
      id: "admissionNumber",
      header: "Admission no.",
      cell: (row) => <Badge variant="outline">{row.admissionNumber}</Badge>,
      sortValue: (row) => row.admissionNumber,
    },
    {
      id: "class",
      header: "Class",
      cell: (row) => row.className ?? "Unassigned",
      sortValue: (row) => row.className ?? "",
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "section",
      header: "Section",
      cell: (row) =>
        row.sectionName ? (
          <Badge variant="outline">{row.sectionName}</Badge>
        ) : (
          "—"
        ),
      sortValue: (row) => row.sectionName ?? "",
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "session",
      header: "Academic session",
      cell: (row) => row.academicSessionName ?? "—",
      sortValue: (row) => row.academicSessionName ?? "",
      className: "hidden xl:table-cell",
      headerClassName: "hidden xl:table-cell",
    },
    {
      id: "admissionDate",
      header: "Admitted",
      cell: (row) => formatAcademicDate(row.admissionDate),
      sortValue: (row) => row.admissionDate,
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getStudentStatusBadgeVariant(row.status)}>
          {formatStudentStatus(row.status)}
        </Badge>
      ),
      sortValue: (row) => row.status,
    },
  ];

  if (canViewProfiles) {
    columns.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) => (
        <Button
          asChild
          variant="ghost"
          size="icon-sm"
          aria-label={`View ${row.name}`}
        >
          <Link href={`/students/${row.id}`}>
            <Eye aria-hidden="true" />
          </Link>
        </Button>
      ),
    });
  }

  const filters: Array<DataTableFilter<StudentDirectoryRow>> = [
    {
      key: "class",
      label: "Class",
      allLabel: "All classes",
      options: classes.map((item) => ({
        label: `${item.name} — ${item.academicSessionName}`,
        value: item.id,
      })),
      getValue: (row) => row.classId ?? "",
    },
    {
      key: "section",
      label: "Section",
      allLabel: "All sections",
      options: sections.map((section) => ({
        label: `${section.className} — ${section.name}`,
        value: section.id,
      })),
      getValue: (row) => row.sectionId ?? "",
    },
    {
      key: "status",
      label: "Status",
      allLabel: "All statuses",
      options: STUDENT_STATUS_OPTIONS.map((option) => ({
        label: option.label,
        value: option.value,
      })),
      getValue: (row) => row.status,
    },
  ];

  return (
    <DataTable
      caption="Student directory"
      columns={columns}
      data={students}
      filters={filters}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [
          row.name,
          row.email,
          row.admissionNumber,
          row.className ?? "unassigned",
          row.sectionName ?? "",
          row.academicSessionName ?? "",
          formatStudentStatus(row.status),
        ].join(" ")
      }
      searchLabel="Search students"
      searchPlaceholder="Search names, emails, or admission numbers..."
      pageSizeOptions={[5, 10, 20]}
      defaultPageSize={5}
      emptyState={
        <EmptyState
          icon={<UserPlus aria-hidden="true" />}
          title="No students yet"
          description="Registered students will appear here with their class, section, and enrollment status."
        />
      }
    />
  );
}
