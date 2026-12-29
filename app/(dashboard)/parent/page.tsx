import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";

import { ParentAttendanceStatisticsPanel } from "@/components/attendance/AttendanceStatisticsPanel";
import { ParentProfileCard } from "@/components/portal/PortalCards";
import {
  ParentChildrenOverview,
  type ParentChildOverview,
} from "@/components/portal/ParentChildrenOverview";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { getParentChildrenAttendanceStatistics } from "@/lib/attendance/statistics";
import {
  getLinkedChildrenForParent,
  getParentChildPortalData,
  getParentPortalProfile,
} from "@/lib/portal/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Parent Portal | EduSync 23",
  description:
    "View your profile and your linked children's attendance, published results, fees, payments, and receipts.",
};

export default async function ParentDashboardPage() {
  const { user, schoolId, school } = await requireSchoolPermissionContext(
    "school.parent_dashboard.view",
  );

  const [profile, children, attendanceStatistics] = await Promise.all([
    getParentPortalProfile(schoolId, user.id),
    getLinkedChildrenForParent(schoolId, user.id),
    getParentChildrenAttendanceStatistics(schoolId, user.id),
  ]);

  const childOverviews: ParentChildOverview[] = await Promise.all(
    children.map(async (child) => {
      const data = await getParentChildPortalData(
        schoolId,
        user.id,
        child.id,
      );

      return { child, record: data?.record ?? null };
    }),
  );

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Parent portal"
        title={profile?.name ?? "Parent portal"}
        description={`Your profile and linked children's attendance, published results, fees, payments, and receipts for ${school.name} (${school.code}).`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/profile">
              <Settings aria-hidden="true" />
              Account profile
            </Link>
          </Button>
        }
      />

      {profile ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <ParentProfileCard
            profile={profile}
            schoolName={school.name}
            schoolCode={school.code}
          />

          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">
                Linked children
              </h2>
              <p className="text-sm text-muted-foreground">
                Only students linked to your parent account are visible here.
              </p>
            </div>
            <ParentChildrenOverview items={childOverviews} />
            <ParentAttendanceStatisticsPanel
              statistics={attendanceStatistics}
            />
          </section>
        </div>
      ) : (
        <ErrorState
          title="Parent profile not linked"
          description="Your account does not have a parent profile in this school yet. Please contact your school administrator."
        />
      )}
    </div>
  );
}
