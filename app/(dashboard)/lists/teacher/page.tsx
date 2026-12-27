import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { TeachersDirectoryTable } from "@/components/teachers/TeachersDirectoryTable";
import { Button } from "@/components/ui/button";
import { TEACHER_VIEW_ROLES } from "@/lib/teachers/access";
import { requireSchoolPermissionContext } from "@/lib/schools/context";
import { getTeachersWithDetails } from "@/lib/teachers/queries";

export const metadata: Metadata = {
  title: "Teachers | EduSync 23",
  description:
    "Browse registered teachers with their employee IDs, subjects, qualifications, and employment status.",
};

export default async function TeachersListPage() {
  const { user, schoolId } = await requireSchoolPermissionContext(
    "teacher.view",
  );
  const teachers = await getTeachersWithDetails(schoolId);
  const canViewProfiles = TEACHER_VIEW_ROLES.includes(user.role);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        title="Teachers"
        description="Browse registered teachers with their employee IDs, subjects, qualifications, and employment status."
        actions={
          canViewProfiles ? (
            <Button asChild size="sm">
              <Link href="/teachers">
                <Settings aria-hidden="true" />
                Manage teachers
              </Link>
            </Button>
          ) : null
        }
      />
      <TeachersDirectoryTable
        teachers={teachers.map((teacher) => ({
          id: teacher.id,
          name: teacher.name,
          email: teacher.email,
          employeeId: teacher.employeeId,
          qualification: teacher.qualification,
          joiningDate: teacher.joiningDate,
          status: teacher.status,
          subjects: teacher.subjects,
          classAssignmentCount: teacher.classAssignmentCount,
          subjectAssignmentCount: teacher.subjectAssignmentCount,
        }))}
        canViewProfiles={canViewProfiles}
      />
    </div>
  );
}
