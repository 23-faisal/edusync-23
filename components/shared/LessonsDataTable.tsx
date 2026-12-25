"use client";

import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";
import { Badge } from "@/components/ui/badge";
import {
  WEEK_DAYS,
  WEEK_DAY_LABELS,
  formatDayLabel,
  formatTimeRange,
} from "@/lib/academic/display";

export type LessonListRow = {
  id: string;
  classId: string;
  className: string;
  academicSessionName: string;
  sectionName: string;
  subjectName: string;
  subjectCode: string;
  teacherName: string | null;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room: string | null;
};

export function LessonsDataTable({
  lessons,
  classes,
}: {
  lessons: LessonListRow[];
  classes: Array<{ id: string; name: string; academicSessionName: string }>;
}) {
  const columns: Array<DataTableColumn<LessonListRow>> = [
    {
      id: "day",
      header: "Day",
      cell: (row) => formatDayLabel(row.dayOfWeek),
      sortValue: (row) =>
        WEEK_DAYS.findIndex((day) => day === row.dayOfWeek),
    },
    {
      id: "time",
      header: "Time",
      cell: (row) => (
        <span className="tabular-nums">
          {formatTimeRange(row.startTime, row.endTime)}
        </span>
      ),
      sortValue: (row) => row.startTime,
    },
    {
      id: "subject",
      header: "Subject",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-medium">{row.subjectName}</span>
          <Badge variant="outline">{row.subjectCode}</Badge>
        </div>
      ),
      sortValue: (row) => row.subjectName,
    },
    {
      id: "class",
      header: "Class",
      cell: (row) => row.className,
      sortValue: (row) => row.className,
    },
    {
      id: "section",
      header: "Section",
      cell: (row) => <Badge variant="outline">{row.sectionName}</Badge>,
      sortValue: (row) => row.sectionName,
    },
    {
      id: "teacher",
      header: "Teacher",
      cell: (row) => row.teacherName ?? "Unassigned",
      sortValue: (row) => row.teacherName ?? "",
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "room",
      header: "Room",
      cell: (row) => row.room || "—",
      sortValue: (row) => row.room ?? "",
      className: "hidden xl:table-cell",
      headerClassName: "hidden xl:table-cell",
    },
  ];

  const filters: Array<DataTableFilter<LessonListRow>> = [
    {
      key: "day",
      label: "Day",
      allLabel: "All days",
      options: WEEK_DAYS.map((day) => ({
        label: WEEK_DAY_LABELS[day],
        value: day,
      })),
      getValue: (row) => row.dayOfWeek,
    },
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
      caption="Class routine lessons"
      columns={columns}
      data={lessons}
      filters={filters}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [
          row.subjectName,
          row.subjectCode,
          row.className,
          row.sectionName,
          row.teacherName ?? "unassigned",
          row.room ?? "",
          row.dayOfWeek,
          row.academicSessionName,
        ].join(" ")
      }
      searchLabel="Search lessons"
      searchPlaceholder="Search subjects, teachers, classes, or rooms..."
      pageSizeOptions={[5, 10, 20]}
      defaultPageSize={5}
    />
  );
}
