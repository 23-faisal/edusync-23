import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { PageHeader } from "@/components/shared/PageHeader";
import { StudentsManager } from "@/components/students/StudentsManager";
import { Button } from "@/components/ui/button";
import {
  canManageStudents,
  STUDENT_READ_ONLY_NOTICE,
  STUDENT_VIEW_ROLES,
} from "@/lib/students/access";
import {
  getStudentClassOptions,
  getStudentSectionOptions,
  getStudentsWithDetails,
} from "@/lib/students/queries";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Manage Students | EduSync 23",
  description:
    "Register students, update their details and class placement, and manage enrollment status.",
};

export default async function StudentsPage() {
  const { user, schoolId } = await requireSchoolRoleContext(
    STUDENT_VIEW_ROLES,
  );
  const canManage = canManageStudents(user);
  const [students, classes, sections] = await Promise.all([
    getStudentsWithDetails(schoolId),
    getStudentClassOptions(schoolId),
    getStudentSectionOptions(schoolId),
  ]);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Student management"
        title="Students"
        description="Register students, assign classes and sections, and keep enrollment details up to date."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/lists/students">
              <ArrowLeft aria-hidden="true" />
              View directory
            </Link>
          </Button>
        }
      />

      {!canManage ? <ReadOnlyNotice message={STUDENT_READ_ONLY_NOTICE} /> : null}

      <StudentsManager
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
          dateOfBirth: student.dateOfBirth,
          phone: student.phone,
          address: student.address,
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
          academicSessionName: section.academicSessionName,
        }))}
        canManage={canManage}
      />
    </div>
  );
}
