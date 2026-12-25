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
  TEACHER_STATUS_OPTIONS,
  formatTeacherStatus,
  getTeacherStatusBadgeVariant,
} from "@/lib/teachers/display";
import type { TeacherSubjectSummary } from "@/lib/teachers/queries";

export type TeacherDirectoryRow = {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  qualification: string | null;
  joiningDate: string | null;
  status: string;
  subjects: TeacherSubjectSummary[];
  classAssignmentCount: number;
  subjectAssignmentCount: number;
};

export function TeachersDirectoryTable({
  teachers,
  canViewProfiles,
}: {
  teachers: TeacherDirectoryRow[];
  canViewProfiles: boolean;
}) {
  const columns: Array<DataTableColumn<TeacherDirectoryRow>> = [
    {
      id: "name",
      header: "Teacher",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.name}</p>
          <p className="text-xs text-muted-foreground">{row.email}</p>
        </div>
      ),
      sortValue: (row) => row.name,
    },
    {
      id: "employeeId",
      header: "Employee ID",
      cell: (row) => <Badge variant="outline">{row.employeeId}</Badge>,
      sortValue: (row) => row.employeeId,
    },
    {
      id: "subjects",
      header: "Subjects",
      cell: (row) =>
        row.subjects.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {row.subjects.slice(0, 2).map((subject) => (
              <Badge key={subject.id} variant="outline">
                {subject.name} ({subject.code})
              </Badge>
            ))}
            {row.subjects.length > 2 ? (
              <Badge variant="secondary">+{row.subjects.length - 2}</Badge>
            ) : null}
          </div>
        ) : (
          "—"
        ),
      sortValue: (row) => row.subjects.map((subject) => subject.name).join(", "),
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "qualification",
      header: "Qualification",
      cell: (row) => row.qualification ?? "—",
      sortValue: (row) => row.qualification ?? "",
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "joiningDate",
      header: "Joined",
      cell: (row) => formatAcademicDate(row.joiningDate),
      sortValue: (row) => row.joiningDate ?? "",
      className: "hidden xl:table-cell",
      headerClassName: "hidden xl:table-cell",
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getTeacherStatusBadgeVariant(row.status)}>
          {formatTeacherStatus(row.status)}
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
          <Link href={`/teachers/${row.id}`}>
            <Eye aria-hidden="true" />
          </Link>
        </Button>
      ),
    });
  }

  const filters: Array<DataTableFilter<TeacherDirectoryRow>> = [
    {
      key: "status",
      label: "Status",
      allLabel: "All statuses",
      options: TEACHER_STATUS_OPTIONS.map((option) => ({
        label: option.label,
        value: option.value,
      })),
      getValue: (row) => row.status,
    },
    {
      key: "classAssignment",
      label: "Class role",
      allLabel: "Any class role",
      options: [
        { label: "Has class assignment", value: "yes" },
        { label: "No class assignment", value: "no" },
      ],
      getValue: (row) => (row.classAssignmentCount > 0 ? "yes" : "no"),
    },
    {
      key: "subjectAssignment",
      label: "Subject role",
      allLabel: "Any subject role",
      options: [
        { label: "Has subject assignment", value: "yes" },
        { label: "No subject assignment", value: "no" },
      ],
      getValue: (row) => (row.subjectAssignmentCount > 0 ? "yes" : "no"),
    },
  ];

  return (
    <DataTable
      caption="Teacher directory"
      columns={columns}
      data={teachers}
      filters={filters}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [
          row.name,
          row.email,
          row.employeeId,
          row.qualification ?? "",
          row.subjects.map((subject) => `${subject.name} ${subject.code}`).join(" "),
          formatTeacherStatus(row.status),
        ].join(" ")
      }
      searchLabel="Search teachers"
      searchPlaceholder="Search names, emails, employee IDs, or subjects..."
      pageSizeOptions={[5, 10, 20]}
      defaultPageSize={5}
      emptyState={
        <EmptyState
          icon={<UserPlus aria-hidden="true" />}
          title="No teachers yet"
          description="Registered teachers will appear here with their employee IDs, subjects, qualifications, and employment status."
        />
      }
    />
  );
}
