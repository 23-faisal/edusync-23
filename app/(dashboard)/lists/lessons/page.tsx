import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";

import { LessonsDataTable } from "@/components/shared/LessonsDataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import {
  getClassesWithDetails,
  getRoutineEntriesWithDetails,
} from "@/lib/academic/queries";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Lessons | EduSync 23",
  description:
    "Browse scheduled class routine lessons by day, subject, class, teacher, and room.",
};

export default async function LessonsListPage() {
  const user = await requireUser();
  const [lessons, classes] = await Promise.all([
    getRoutineEntriesWithDetails(),
    getClassesWithDetails(),
  ]);
  const canManage = user.role === "admin" && !user.isGuest;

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
