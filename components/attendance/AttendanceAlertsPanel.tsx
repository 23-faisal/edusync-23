"use client";

import {
  BellRing,
  CheckCircle2,
  Circle,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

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
import { formatAcademicDate } from "@/lib/academic/display";
import { setAttendanceAlertReadStateAction } from "@/lib/attendance/alert-actions";
import type { AttendanceAlertRecord } from "@/lib/attendance/alert-queries";
import {
  formatAttendanceAlertRule,
  formatAttendanceMonth,
} from "@/lib/attendance/display";

export function AttendanceAlertsPanel({
  alerts,
  title = "Absence alerts",
  description = "Class-teacher alerts for consecutive and monthly student absence thresholds.",
  readOnly = false,
}: {
  alerts: AttendanceAlertRecord[];
  title?: string;
  description?: string;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [pendingAlertId, setPendingAlertId] = useState<string | null>(null);
  const unreadCount = alerts.filter((alert) => !alert.readAt).length;

  async function toggleReadState(alert: AttendanceAlertRecord) {
    setPendingAlertId(alert.id);

    try {
      const result = await setAttendanceAlertReadStateAction({
        alertId: alert.id,
        read: !alert.readAt,
      });

      if (result.status === "success") {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.error("Unable to update the absence alert. Please try again.");
    } finally {
      setPendingAlertId(null);
    }
  }

  return (
    <Card className="bg-white">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <BellRing className="size-4" aria-hidden="true" />
              {title}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {readOnly ? (
              <Badge variant="outline">Preview read-only</Badge>
            ) : null}
            <Badge variant={unreadCount > 0 ? "destructive" : "outline"}>
              {unreadCount} unread
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {alerts.length === 0 ? (
          <EmptyState
            icon={<BellRing aria-hidden="true" />}
            title="No absence alerts"
            description="Alerts appear when an assigned student is absent for 2 consecutive school days or 3 school days in the same month."
          />
        ) : (
          <ul className="space-y-3">
            {alerts.map((alert) => {
              const isUnread = !alert.readAt;
              const isPending = pendingAlertId === alert.id;

              return (
                <li
                  key={alert.id}
                  className={`rounded-xl border p-4 ${
                    isUnread
                      ? "border-amber-200 bg-amber-50/60"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-slate-900">
                          {alert.studentName}
                        </p>
                        <Badge variant={isUnread ? "destructive" : "outline"}>
                          {isUnread ? "Unread" : "Read"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {alert.admissionNumber}
                        {alert.className
                          ? ` · ${alert.className}`
                          : ""}
                        {alert.sectionName
                          ? ` · Section ${alert.sectionName}`
                          : ""}
                      </p>
                      <p className="text-sm font-medium text-slate-800">
                        {formatAttendanceAlertRule(alert.rule)} ·{" "}
                        {formatAttendanceMonth(alert.month)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Latest absence: {formatAcademicDate(alert.triggerDate)}{" "}
                        · {alert.absenceCount} recorded absence
                        {alert.absenceCount === 1 ? "" : "s"} for this rule ·
                        Assigned to {alert.recipientName}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button asChild variant="outline" size="sm">
                        <Link
                          href={`/attendance-follow-up?studentId=${alert.studentId}&alertId=${alert.id}`}
                        >
                          Contact parent
                        </Link>
                      </Button>
                      {readOnly ? null : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => void toggleReadState(alert)}
                        >
                          {isPending ? (
                            <Loader2
                              className="animate-spin"
                              aria-hidden="true"
                            />
                          ) : isUnread ? (
                            <CheckCircle2 aria-hidden="true" />
                          ) : (
                            <Circle aria-hidden="true" />
                          )}
                          {isPending
                            ? "Updating..."
                            : isUnread
                              ? "Mark read"
                              : "Mark unread"}
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
