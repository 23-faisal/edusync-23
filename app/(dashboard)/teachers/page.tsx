import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { PageHeader } from "@/components/shared/PageHeader";
import { TeachersManager } from "@/components/teachers/TeachersManager";
import { Button } from "@/components/ui/button";
import { requireSchoolRoleContext } from "@/lib/schools/context";
import {
  canManageTeachers,
  TEACHER_READ_ONLY_NOTICE,
  TEACHER_VIEW_ROLES,
} from "@/lib/teachers/access";
import { getTeachersWithDetails } from "@/lib/teachers/queries";

export const metadata: Metadata = {
  title: "Manage Teachers | EduSync 23",
  description:
    "Register teachers, update their employment details, and manage teacher status.",
};

export default async function TeachersPage() {
  const { user, schoolId } = await requireSchoolRoleContext(
    TEACHER_VIEW_ROLES,
  );
  const canManage = canManageTeachers(user);
  const teachers = await getTeachersWithDetails(schoolId);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Teacher management"
        title="Teachers"
        description="Register teachers, keep employment and qualification details current, and manage teaching status."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/lists/teacher">
              <ArrowLeft aria-hidden="true" />
              View directory
            </Link>
          </Button>
        }
      />

      {!canManage ? (
        <ReadOnlyNotice message={TEACHER_READ_ONLY_NOTICE} />
      ) : null}

      <TeachersManager
        teachers={teachers.map((teacher) => ({
          id: teacher.id,
          name: teacher.name,
          email: teacher.email,
          employeeId: teacher.employeeId,
          phone: teacher.phone,
          address: teacher.address,
          qualification: teacher.qualification,
          joiningDate: teacher.joiningDate,
          status: teacher.status,
          subjects: teacher.subjects,
          classAssignmentCount: teacher.classAssignmentCount,
          subjectAssignmentCount: teacher.subjectAssignmentCount,
        }))}
        canManage={canManage}
      />
    </div>
  );
}
