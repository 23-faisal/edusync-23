import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";

import { AttendanceStatisticsPanel } from "@/components/attendance/AttendanceStatisticsPanel";
import { StudentPortalSections } from "@/components/portal/StudentPortalSections";
import { StudentProfileCard } from "@/components/portal/PortalCards";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { getStudentOwnAttendanceStatistics } from "@/lib/attendance/statistics";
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
  const [record, attendanceStatistics] = await Promise.all([
    getStudentPortalData(schoolId, user.id),
    getStudentOwnAttendanceStatistics(schoolId, user.id),
  ]);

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
          <AttendanceStatisticsPanel
            student={attendanceStatistics}
            title="My attendance summary"
            description="Personal attendance statistics for your own student account in this school."
            studentLabel="My attendance"
          />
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
