import type { Metadata } from "next";

import { AcademicAssignmentsManager } from "@/components/academic/AcademicAssignmentsManager";
import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  ACADEMIC_VIEW_ROLES,
  canManageAcademics,
  READ_ONLY_NOTICE,
} from "@/lib/academic/access";
import {
  getClassAssignmentsWithDetails,
  getClassesWithDetails,
  getSectionsWithDetails,
  getSubjectsWithDetails,
  getTeacherAssignmentsWithDetails,
  getTeacherOptions,
} from "@/lib/academic/queries";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Assignments | EduSync 23",
  description:
    "Assign class teachers and subject teachers to classes and sections.",
};

export default async function AcademicAssignmentsPage() {
  const { user, schoolId } = await requireSchoolRoleContext(
    ACADEMIC_VIEW_ROLES,
  );
  const canManage = canManageAcademics(user);
  const [
    classAssignments,
    teacherAssignments,
    teachers,
    classes,
    sections,
    subjects,
  ] = await Promise.all([
    getClassAssignmentsWithDetails(schoolId),
    getTeacherAssignmentsWithDetails(schoolId),
    getTeacherOptions(schoolId),
    getClassesWithDetails(schoolId),
    getSectionsWithDetails(schoolId),
    getSubjectsWithDetails(schoolId),
  ]);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Academic management"
        title="Assignments"
        description="Designate class teachers for each section and assign subject teachers to classes."
      />

      {!canManage ? <ReadOnlyNotice message={READ_ONLY_NOTICE} /> : null}

      <AcademicAssignmentsManager
        classAssignments={classAssignments.map((assignment) => ({
          id: assignment.id,
          teacherId: assignment.teacherId,
          teacherName: assignment.teacherName,
          teacherEmail: assignment.teacherEmail,
          classId: assignment.classId,
          className: assignment.className,
          academicSessionName: assignment.academicSessionName,
          sectionId: assignment.sectionId,
          sectionName: assignment.sectionName,
        }))}
        teacherAssignments={teacherAssignments.map((assignment) => ({
          id: assignment.id,
          teacherId: assignment.teacherId,
          teacherName: assignment.teacherName,
          teacherEmail: assignment.teacherEmail,
          subjectId: assignment.subjectId,
          subjectName: assignment.subjectName,
          subjectCode: assignment.subjectCode,
          classId: assignment.classId,
          className: assignment.className,
          academicSessionName: assignment.academicSessionName,
          sectionId: assignment.sectionId,
          sectionName: assignment.sectionName,
        }))}
        teachers={teachers.map((teacher) => ({
          id: teacher.id,
          name: teacher.name,
          email: teacher.email,
          employeeId: teacher.employeeId,
          status: teacher.status,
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
        subjects={subjects.map((subject) => ({
          id: subject.id,
          name: subject.name,
          code: subject.code,
          isActive: subject.isActive,
        }))}
        canManage={canManage}
      />
    </div>
  );
}
