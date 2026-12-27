import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";

import { StudentPortalSections } from "@/components/portal/StudentPortalSections";
import { StudentProfileCard } from "@/components/portal/PortalCards";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { getStudentPortalData } from "@/lib/portal/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Student Portal | EduSync 23",
  description:
    "View your student profile, attendance, published results, fees, payments, and receipts.",
};

export default async function StudentDashboardPage() {
  const { user, schoolId, school } = await requireSchoolPermissionContext(
    "school.student_dashboard.view",
  );
  const record = await getStudentPortalData(schoolId, user.id);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Student portal"
        title={record?.profile.name ?? "Student portal"}
        description={`Your profile, attendance, published results, fees, payments, and receipts for ${school.name} (${school.code}).`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/profile">
              <Settings aria-hidden="true" />
              Account profile
            </Link>
          </Button>
        }
      />

      {record ? (
        <>
          <StudentProfileCard profile={record.profile} />
          <StudentPortalSections record={record} />
        </>
      ) : (
        <ErrorState
          title="Student profile not linked"
          description="Your account does not have a student profile in this school yet. Please contact your school administrator."
        />
      )}
    </div>
  );
}
