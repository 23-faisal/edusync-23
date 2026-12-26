import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";

import { LessonsDataTable } from "@/components/shared/LessonsDataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import {
  ACADEMIC_VIEW_ROLES,
  canManageAcademics,
} from "@/lib/academic/access";
import {
  getClassesWithDetails,
  getRoutineEntriesWithDetails,
} from "@/lib/academic/queries";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Lessons | EduSync 23",
  description:
    "Browse scheduled class routine lessons by day, subject, class, teacher, and room.",
};

export default async function LessonsListPage() {
  const { user, schoolId } = await requireSchoolRoleContext(
    ACADEMIC_VIEW_ROLES,
  );
  const [lessons, classes] = await Promise.all([
    getRoutineEntriesWithDetails(schoolId),
    getClassesWithDetails(schoolId),
  ]);
  const canManage = canManageAcademics(user);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        title="Lessons"
        description="Browse scheduled class routine lessons by day, subject, class, teacher, and room."
        actions={
          canManage ? (
            <Button asChild size="sm">
              <Link href="/academic/routine">
                <Settings aria-hidden="true" />
                Manage routine
              </Link>
            </Button>
          ) : null
        }
      />
      <LessonsDataTable
        lessons={lessons.map((lesson) => ({
          id: lesson.id,
          classId: lesson.classId,
          className: lesson.className,
          academicSessionName: lesson.academicSessionName,
          sectionName: lesson.sectionName,
          subjectName: lesson.subjectName,
          subjectCode: lesson.subjectCode,
          teacherName: lesson.teacherName,
          dayOfWeek: lesson.dayOfWeek,
          startTime: lesson.startTime,
          endTime: lesson.endTime,
          room: lesson.room,
        }))}
        classes={classes.map((item) => ({
          id: item.id,
          name: item.name,
          academicSessionName: item.academicSessionName,
        }))}
      />
    </div>
  );
}
