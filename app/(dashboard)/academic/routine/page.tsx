import type { Metadata } from "next";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { AcademicRoutineManager } from "@/components/academic/AcademicRoutineManager";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  ACADEMIC_VIEW_ROLES,
  canManageAcademics,
  READ_ONLY_NOTICE,
} from "@/lib/academic/access";
import {
  getClassesWithDetails,
  getRoutineEntriesWithDetails,
  getSectionsWithDetails,
  getSubjectsWithDetails,
  getTeacherOptions,
} from "@/lib/academic/queries";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Class Routine | EduSync 23",
  description:
    "Build and manage the weekly class routine with conflict checks.",
};

export default async function AcademicRoutinePage() {
  const { user, schoolId } = await requireSchoolRoleContext(
    ACADEMIC_VIEW_ROLES,
  );
  const canManage = canManageAcademics(user);
  const [entries, classes, sections, subjects, teachers] = await Promise.all([
    getRoutineEntriesWithDetails(schoolId),
    getClassesWithDetails(schoolId),
    getSectionsWithDetails(schoolId),
    getSubjectsWithDetails(schoolId),
    getTeacherOptions(schoolId),
  ]);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Academic management"
        title="Class routine"
        description="Schedule weekly lessons by class, section, subject, and teacher while preventing timetable conflicts."
      />

      {!canManage ? <ReadOnlyNotice message={READ_ONLY_NOTICE} /> : null}

      <AcademicRoutineManager
        entries={entries.map((entry) => ({
          id: entry.id,
          classId: entry.classId,
          className: entry.className,
          academicSessionName: entry.academicSessionName,
          sectionId: entry.sectionId,
          sectionName: entry.sectionName,
          subjectId: entry.subjectId,
          subjectName: entry.subjectName,
          subjectCode: entry.subjectCode,
          teacherId: entry.teacherId,
          teacherName: entry.teacherName,
          dayOfWeek: entry.dayOfWeek,
          startTime: entry.startTime,
          endTime: entry.endTime,
          room: entry.room,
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
        teachers={teachers.map((teacher) => ({
          id: teacher.id,
          name: teacher.name,
          email: teacher.email,
          employeeId: teacher.employeeId,
          status: teacher.status,
        }))}
        canManage={canManage}
      />
    </div>
  );
}
