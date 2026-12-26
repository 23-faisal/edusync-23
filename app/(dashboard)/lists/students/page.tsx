import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { StudentsDirectoryTable } from "@/components/students/StudentsDirectoryTable";
import { Button } from "@/components/ui/button";
import {
  getStudentClassOptions,
  getStudentSectionOptions,
  getStudentsWithDetails,
} from "@/lib/students/queries";
import {
  STUDENT_DIRECTORY_ROLES,
  STUDENT_VIEW_ROLES,
} from "@/lib/students/access";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Students | EduSync 23",
  description:
    "Browse registered students with their admission numbers, classes, sections, and enrollment status.",
};

export default async function StudentsListPage() {
  const { user, schoolId } = await requireSchoolRoleContext(
    STUDENT_DIRECTORY_ROLES,
  );
  const [students, classes, sections] = await Promise.all([
    getStudentsWithDetails(schoolId),
    getStudentClassOptions(schoolId),
    getStudentSectionOptions(schoolId),
  ]);
  const canViewProfiles = STUDENT_VIEW_ROLES.includes(user.role);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        title="Students"
        description="Browse registered students with their admission numbers, classes, sections, and enrollment status."
        actions={
          canViewProfiles ? (
            <Button asChild size="sm">
              <Link href="/students">
                <Settings aria-hidden="true" />
                Manage students
              </Link>
            </Button>
          ) : null
        }
      />
      <StudentsDirectoryTable
        students={students.map((student) => ({
          id: student.id,
          name: student.name,
          email: student.email,
          admissionNumber: student.admissionNumber,
          classId: student.classId,
          sectionId: student.sectionId,
          className: student.className,
          sectionName: student.sectionName,
          academicSessionName: student.academicSessionName,
          admissionDate: student.admissionDate,
          status: student.status,
        }))}
        classes={classes.map((item) => ({
          id: item.id,
          name: item.name,
          academicSessionName: item.academicSessionName,
        }))}
        sections={sections.map((section) => ({
          id: section.id,
          classId: section.classId,
          name: section.name,
          className: section.className,
        }))}
        canViewProfiles={canViewProfiles}
      />
    </div>
  );
}
