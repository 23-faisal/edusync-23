import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CircleCheck,
  CircleSlash,
  History,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";

import { PlatformAttendanceStatisticsPanel } from "@/components/attendance/AttendanceStatisticsPanel";
import { AuditLogTable } from "@/components/schools/AuditLogTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requirePermission } from "@/lib/auth/guards";
import {
  formatSchoolStatus,
  getSchoolStatusBadgeVariant,
} from "@/lib/schools/display";
import { getPlatformAttendanceStatistics } from "@/lib/attendance/statistics";
import { getSuperAdminOverview } from "@/lib/schools/management-queries";
import { getOptionalSchoolContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Super Admin Overview | EduSync 23",
  description:
    "Manage schools, onboard school administrators and accounts users, and review platform-wide history.",
};

export default async function SuperAdminDashboardPage() {
  const user = await requirePermission("platform.schools.view");

  const [context, overview, attendanceStatistics] = await Promise.all([
    getOptionalSchoolContext(),
    getSuperAdminOverview(),
    getPlatformAttendanceStatistics(),
  ]);

  const stats = [
    {
      label: "Total schools",
      value: overview.totalSchools,
      description: `${overview.activeSchools} active`,
      icon: Building2,
    },
    {
      label: "Active schools",
      value: overview.activeSchools,
      description: "Can sign in and use the platform",
      icon: CircleCheck,
    },
    {
      label: "Suspended schools",
      value: overview.suspendedSchools,
      description: "Access blocked until reactivated",
      icon: CircleSlash,
    },
    {
      label: "School users",
      value: overview.totalSchoolUsers,
      description: "All roles across every school",
      icon: Users,
    },
    {
      label: "Administrators",
      value: overview.totalAdmins,
      description: "School-level admins",
      icon: ShieldCheck,
    },
    {
      label: "Accounts users",
      value: overview.totalAccountsUsers,
      description: "Finance and accounts staff",
      icon: UserCog,
    },
  ];

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Platform administration"
        title="Super Admin Overview"
        description={`Welcome, ${user.name ?? "Super Admin"}. Manage schools across the platform, onboard school staff accounts, and review global history.`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/super-admin/history">
                <History aria-hidden="true" />
                Global history
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/super-admin/schools">
                <Building2 aria-hidden="true" />
                Manage schools
              </Link>
            </Button>
          </>
        }
      />

      {context ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          <p>
            Active school:{" "}
            <span className="font-semibold">{context.school.name}</span>{" "}
            <span className="font-mono text-xs">({context.school.code})</span>.
            School tools you open from the sidebar use this school.
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href={`/super-admin/schools/${context.school.id}`}>
              View school
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          No active school is selected. Select one from the top bar to work
          inside a school, or clear it to manage schools globally.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="bg-white" size="sm">
              <CardHeader>
                <CardDescription>{stat.label}</CardDescription>
                <CardAction>
                  <Icon
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </CardAction>
                <CardTitle className="text-2xl tabular-nums">
                  {stat.value}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  {stat.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <PlatformAttendanceStatisticsPanel statistics={attendanceStatistics} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card className="bg-white">
          <CardHeader>
            <CardTitle>Schools</CardTitle>
            <CardDescription>
              Schools currently registered on the platform.
            </CardDescription>
            <CardAction>
              <Button asChild variant="outline" size="xs">
                <Link href="/super-admin/schools">
                  View all
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-2">
            {overview.schools.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No schools have been created yet.
              </p>
            ) : (
              overview.schools.slice(0, 6).map((school) => (
                <div
                  key={school.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/super-admin/schools/${school.id}`}
                      className="block truncate text-sm font-medium hover:underline"
                    >
                      {school.name}
                    </Link>
                    <p className="font-mono text-xs text-muted-foreground">
                      {school.code} · {school.adminCount} admin
                      {school.adminCount === 1 ? "" : "s"} ·{" "}
                      {school.userCount} user
                      {school.userCount === 1 ? "" : "s"}
                    </p>
                  </div>
                  <Badge variant={getSchoolStatusBadgeVariant(school.status)}>
                    {formatSchoolStatus(school.status)}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="bg-white">
          <CardHeader>
            <CardTitle>Recent history</CardTitle>
            <CardDescription>
              The latest audited actions across all schools.
            </CardDescription>
            <CardAction>
              <Button asChild variant="outline" size="xs">
                <Link href="/super-admin/history">
                  Open history
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <AuditLogTable logs={overview.recentAuditLogs} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
