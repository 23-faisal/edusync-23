import { UserRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatAcademicDate } from "@/lib/academic/display";
import type {
  ParentPortalProfile,
  PortalStudentProfile,
} from "@/lib/portal/queries";
import {
  formatStudentStatus,
  getStudentStatusBadgeVariant,
} from "@/lib/students/display";

export function ParentProfileCard({
  profile,
  schoolName,
  schoolCode,
}: {
  profile: ParentPortalProfile;
  schoolName: string;
  schoolCode: string;
}) {
  return (
    <Card className="bg-white">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <UserRound className="size-4" aria-hidden="true" />
          Parent profile
        </CardTitle>
        <CardDescription>
          Your account and contact details for {schoolName} ({schoolCode}).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Full name
            </dt>
            <dd className="mt-1 font-medium">{profile.name}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Account status
            </dt>
            <dd className="mt-1">
              <Badge variant={profile.userIsActive ? "default" : "secondary"}>
                {profile.userIsActive ? "Active" : "Inactive"}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Username
            </dt>
            <dd className="mt-1 break-all font-mono text-xs">
              {profile.username ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Email
            </dt>
            <dd className="mt-1 break-all text-xs">{profile.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Phone
            </dt>
            <dd className="mt-1">{profile.phone ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Occupation
            </dt>
            <dd className="mt-1">{profile.occupation ?? "—"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Address
            </dt>
            <dd className="mt-1 whitespace-pre-line">{profile.address ?? "—"}</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}

export function StudentProfileCard({
  profile,
}: {
  profile: PortalStudentProfile;
}) {
  return (
    <Card className="bg-white">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <UserRound className="size-4" aria-hidden="true" />
          Student profile
        </CardTitle>
        <CardDescription>
          Your personal, admission, and class placement details.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Full name
            </dt>
            <dd className="mt-1 font-medium">{profile.name}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Admission number
            </dt>
            <dd className="mt-1">
              <Badge variant="outline">{profile.admissionNumber}</Badge>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Status
            </dt>
            <dd className="mt-1">
              <Badge variant={getStudentStatusBadgeVariant(profile.status)}>
                {formatStudentStatus(profile.status)}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Class
            </dt>
            <dd className="mt-1">{profile.className ?? "Unassigned"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Section
            </dt>
            <dd className="mt-1">{profile.sectionName ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Academic session
            </dt>
            <dd className="mt-1">{profile.academicSessionName ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Username
            </dt>
            <dd className="mt-1 break-all font-mono text-xs">
              {profile.username ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Email
            </dt>
            <dd className="mt-1 break-all text-xs">{profile.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Phone
            </dt>
            <dd className="mt-1">{profile.phone ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Date of birth
            </dt>
            <dd className="mt-1">{formatAcademicDate(profile.dateOfBirth)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Admission date
            </dt>
            <dd className="mt-1">
              {formatAcademicDate(profile.admissionDate)}
            </dd>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Address
            </dt>
            <dd className="mt-1 whitespace-pre-line">{profile.address ?? "—"}</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}
