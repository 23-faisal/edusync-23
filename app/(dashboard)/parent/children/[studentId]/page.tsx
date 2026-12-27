import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { StudentPortalSections } from "@/components/portal/StudentPortalSections";
import { StudentProfileCard } from "@/components/portal/PortalCards";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatParentRelationship } from "@/lib/parents/display";
import { getParentChildPortalData } from "@/lib/portal/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Child Portal | EduSync 23",
  description:
    "View a linked child's profile, attendance, published results, fees, payments, and receipts.",
};

export default async function ParentChildPortalPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const { user, schoolId } = await requireSchoolPermissionContext(
    "school.parent_dashboard.view",
  );
  const { studentId } = await params;
  const data = await getParentChildPortalData(schoolId, user.id, studentId);

  if (!data) {
    notFound();
  }

  const { link, record } = data;
  const { profile } = record;

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Child portal"
        title={profile.name}
        description={`Admission ${profile.admissionNumber} · ${profile.className ?? "Unassigned"}${profile.sectionName ? ` · Section ${profile.sectionName}` : ""}`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/parent">
              <ArrowLeft aria-hidden="true" />
              Back to parent portal
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Badge variant="outline">
          {formatParentRelationship(link.relationship)}
        </Badge>
        {link.isPrimary ? <Badge variant="secondary">Primary guardian</Badge> : null}
        <span>Records below are scoped to this linked child only.</span>
      </div>

      <StudentProfileCard profile={profile} />
      <StudentPortalSections record={record} />
    </div>
  );
}
