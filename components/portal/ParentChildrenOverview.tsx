import { ArrowRight, GraduationCap } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatParentRelationship } from "@/lib/parents/display";
import { formatPortalAmount } from "@/lib/portal/display";
import type {
  ParentLinkedChild,
  PortalStudentRecord,
} from "@/lib/portal/queries";

export type ParentChildOverview = {
  child: ParentLinkedChild;
  record: PortalStudentRecord | null;
};

export function ParentChildrenOverview({
  items,
}: {
  items: ParentChildOverview[];
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon={<GraduationCap aria-hidden="true" />}
        title="No linked children yet"
        description="Your school administrator must link a student account to your parent profile before portal records appear here."
      />
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {items.map(({ child, record }) => {
        const outstanding = record
          ? record.fees.reduce((total, fee) => total + fee.balance, 0)
          : 0;
        const attendanceTotal = record?.attendance.summary.total ?? 0;
        const absentTotal = record?.attendance.summary.absent ?? 0;
        const resultsTotal = record?.results.length ?? 0;

        return (
          <Card key={child.id} className="bg-white">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{child.name}</CardTitle>
                  <CardDescription>
                    Admission {child.admissionNumber} ·{" "}
                    {child.className ?? "Unassigned"}
                    {child.sectionName
                      ? ` · Section ${child.sectionName}`
                      : ""}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline">
                    {formatParentRelationship(child.relationship)}
                  </Badge>
                  {child.isPrimary ? (
                    <Badge variant="secondary">Primary</Badge>
                  ) : null}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                <div>
                  <dt className="text-xs text-muted-foreground">Attendance</dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums">
                    {record
                      ? `${attendanceTotal - absentTotal}/${attendanceTotal}`
                      : "—"}
                  </dd>
                  <dd className="text-[11px] text-muted-foreground">
                    present/records
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">
                    Published results
                  </dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums">
                    {resultsTotal}
                  </dd>
                  <dd className="text-[11px] text-muted-foreground">
                    official exams
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Balance</dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums">
                    {record ? formatPortalAmount(outstanding) : "—"}
                  </dd>
                  <dd className="text-[11px] text-muted-foreground">
                    outstanding fees
                  </dd>
                </div>
              </dl>

              <Button asChild className="w-full sm:w-auto">
                <Link href={`/parent/children/${child.id}`}>
                  Open child records
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
