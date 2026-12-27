import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Globe,
  Mail,
  MapPin,
  Phone,
  UserRound,
} from "lucide-react";

import { AuditLogTable } from "@/components/schools/AuditLogTable";
import { ChangeAdminPasswordDialog } from "@/components/schools/ChangeAdminPasswordDialog";
import { EditSchoolDialog } from "@/components/schools/EditSchoolDialog";
import { OnboardSchoolUserDialog } from "@/components/schools/OnboardSchoolUserDialog";
import { SchoolStatusControl } from "@/components/schools/SchoolStatusControl";
import { EmptyState } from "@/components/shared/EmptyState";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getRoleLabel } from "@/lib/auth/roles";
import { requirePermission } from "@/lib/auth/guards";
import {
  formatSchoolDateTime,
  formatSchoolStatus,
  getSchoolStatusBadgeVariant,
} from "@/lib/schools/display";
import { getManagedSchoolById } from "@/lib/schools/management-queries";

export const metadata: Metadata = {
  title: "School Details | EduSync 23",
  description:
    "Review a school's profile, manage its Administrator and Accounts accounts, and inspect its history.",
};

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-slate-200 px-3 py-2">
      <span className="mt-0.5 text-muted-foreground" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0 space-y-0.5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="break-words text-sm">{value}</p>
      </div>
    </div>
  );
}

export default async function SuperAdminSchoolDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("platform.schools.view");
  const { id } = await params;
  const school = await getManagedSchoolById(id);

  if (!school) {
    notFound();
  }

  const adminCount = school.staff.filter(
    (member) => member.role === "admin",
  ).length;
  const accountsCount = school.staff.filter(
    (member) => member.role === "accounts",
  ).length;

  return (
    <div className="space-y-6 p-4">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/super-admin/schools">
            <ArrowLeft aria-hidden="true" />
            Back to schools
          </Link>
        </Button>
      </div>

      <PageHeader
        eyebrow={`School ID: ${school.code}`}
        title={school.name}
        description="Manage school details, access status, and the school-level Administrator and Accounts accounts."
        actions={
          <>
            <EditSchoolDialog school={school} />
            <SchoolStatusControl school={school} />
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={getSchoolStatusBadgeVariant(school.status)}>
          {formatSchoolStatus(school.status)}
        </Badge>
        <span className="text-xs text-muted-foreground">
          Created {formatSchoolDateTime(school.createdAt)} · Updated{" "}
          {formatSchoolDateTime(school.updatedAt)}
        </span>
      </div>

      {school.status === "suspended" ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          This school is suspended. Its users cannot sign in until it is
          reactivated.
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card className="bg-white">
          <CardHeader>
            <CardTitle>School profile</CardTitle>
            <CardDescription>
              Contact and profile details used across the platform.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <DetailRow
              icon={<Building2 className="size-4" />}
              label="School name"
              value={school.name}
            />
            <DetailRow
              icon={<Building2 className="size-4" />}
              label="School ID"
              value={school.code}
            />
            <DetailRow
              icon={<Mail className="size-4" />}
              label="Contact email"
              value={school.contactEmail ?? "—"}
            />
            <DetailRow
              icon={<Phone className="size-4" />}
              label="Contact phone"
              value={school.contactPhone ?? "—"}
            />
            <DetailRow
              icon={<Globe className="size-4" />}
              label="Website"
              value={school.website ?? "—"}
            />
            <DetailRow
              icon={<MapPin className="size-4" />}
              label="Address"
              value={school.address ?? "—"}
            />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="bg-white">
            <CardHeader>
              <CardTitle>School staff accounts</CardTitle>
              <CardDescription>
                {adminCount} Administrator{adminCount === 1 ? "" : "s"} and{" "}
                {accountsCount} Accounts user
                {accountsCount === 1 ? "" : "s"} can sign in with School ID{" "}
                <span className="font-mono font-medium">{school.code}</span>.
              </CardDescription>
              <CardAction className="flex flex-wrap justify-end gap-2">
                <OnboardSchoolUserDialog
                  schoolId={school.id}
                  schoolCode={school.code}
                  schoolName={school.name}
                  role="admin"
                />
                <OnboardSchoolUserDialog
                  schoolId={school.id}
                  schoolCode={school.code}
                  schoolName={school.name}
                  role="accounts"
                />
              </CardAction>
            </CardHeader>
            <CardContent>
              {school.staff.length === 0 ? (
                <EmptyState
                  title="No staff accounts yet"
                  description="Add an Administrator first so the school can sign in and manage its own users, then add an Accounts user for finance."
                />
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Username</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {school.staff.map((member) => (
                        <TableRow key={member.id}>
                          <TableCell>
                            <div className="space-y-0.5">
                              <p className="font-medium">{member.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {member.email}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {member.username ?? "—"}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {getRoleLabel(member.role)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                member.isActive ? "default" : "secondary"
                              }
                            >
                              {member.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {member.role === "admin" ? (
                              <ChangeAdminPasswordDialog
                                admin={{
                                  id: member.id,
                                  name: member.name,
                                  username: member.username,
                                }}
                              />
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                Managed by school admin
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader>
              <CardTitle>Recent school history</CardTitle>
              <CardDescription>
                Audited actions recorded for this school.
              </CardDescription>
              <CardAction>
                <Button asChild variant="outline" size="xs">
                  <Link href="/super-admin/history">
                    Open global history
                  </Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              <AuditLogTable logs={school.recentAuditLogs} showSchool={false} />
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <UserRound className="size-3.5" aria-hidden="true" />
        Super Admin authority: create or edit schools, suspend or reactivate
        access, onboard Administrators and Accounts users, and change
        Administrator passwords.
      </div>
    </div>
  );
}
