"use client";

import {
  DataTable,
  type DataTableColumn,
} from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { getRoleLabel } from "@/lib/auth/roles";
import {
  formatAuditAction,
  formatAuditMetadata,
  formatSchoolDateTime,
} from "@/lib/schools/display";
import type { AuditLogEntry } from "@/lib/schools/management-queries";

export function AuditLogTable({
  logs,
  showSchool = true,
}: {
  logs: AuditLogEntry[];
  showSchool?: boolean;
}) {
  const columns: Array<DataTableColumn<AuditLogEntry>> = [
    {
      id: "createdAt",
      header: "When",
      cell: (entry) => (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          {formatSchoolDateTime(entry.createdAt)}
        </span>
      ),
      sortValue: (entry) => new Date(entry.createdAt).getTime(),
    },
    {
      id: "action",
      header: "Action",
      cell: (entry) => (
        <div className="min-w-44 space-y-0.5">
          <p className="font-medium">{formatAuditAction(entry.action)}</p>
          <p className="text-xs text-muted-foreground">
            {entry.entityType}
            {entry.entityId ? ` · ${entry.entityId.slice(0, 8)}` : ""}
          </p>
        </div>
      ),
      sortValue: (entry) => entry.action,
    },
  ];

  if (showSchool) {
    columns.push({
      id: "school",
      header: "School",
      cell: (entry) => (
        <div className="min-w-32 space-y-0.5">
          <p className="font-medium">{entry.schoolName ?? "Platform"}</p>
          {entry.schoolCode ? (
            <p className="font-mono text-xs text-muted-foreground">
              {entry.schoolCode}
            </p>
          ) : null}
        </div>
      ),
      sortValue: (entry) => entry.schoolName ?? "Platform",
    });
  }

  columns.push(
    {
      id: "actor",
      header: "Actor",
      cell: (entry) => (
        <div className="min-w-32 space-y-0.5">
          <p className="font-medium">
            {entry.actorName ?? entry.actorEmail ?? "System"}
          </p>
          <p className="text-xs text-muted-foreground">
            {entry.actorRole
              ? getRoleLabel(entry.actorRole)
              : entry.actorUsername ?? "Automated"}
          </p>
        </div>
      ),
      sortValue: (entry) =>
        entry.actorName ?? entry.actorEmail ?? "System",
    },
    {
      id: "details",
      header: "Details",
      cell: (entry) => (
        <span className="block max-w-md break-words text-xs text-muted-foreground">
          {formatAuditMetadata(entry.metadata)}
        </span>
      ),
    },
  );

  return (
    <DataTable
      caption="History and audit log"
      columns={columns}
      data={logs}
      getRowId={(entry) => entry.id}
      getSearchValue={(entry) =>
        [
          formatAuditAction(entry.action),
          entry.action,
          entry.entityType,
          entry.entityId ?? "",
          entry.schoolName ?? "",
          entry.schoolCode ?? "",
          entry.actorName ?? "",
          entry.actorEmail ?? "",
          entry.actorUsername ?? "",
          formatAuditMetadata(entry.metadata),
        ].join(" ")
      }
      searchLabel="Search history"
      searchPlaceholder="Search by action, school, actor, or details..."
      pageSizeOptions={[10, 25, 50]}
      emptyState={
        <EmptyState
          title="No history yet"
          description="School and account changes will be recorded here."
        />
      }
    />
  );
}
