import type { Metadata } from "next";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { ExamsManager } from "@/components/exams/ExamsManager";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  getAcademicSessions,
  getClassesWithDetails,
  getSubjectsWithDetails,
} from "@/lib/academic/queries";
import {
  canManageExams,
  EXAM_GUEST_READ_ONLY_MESSAGE,
  EXAM_READ_ONLY_NOTICE,
} from "@/lib/exams/access";
import { getExamsWithSchedules } from "@/lib/exams/queries";
import type {
  ExamClassOption,
  ExamSessionOption,
  ExamSubjectOption,
} from "@/lib/exams/types";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Examinations | EduSync 23",
  description:
    "Create examinations and manage exam schedules for classes and subjects.",
};

export default async function ExamsPage() {
  const { user, schoolId, isGuest } = await requireSchoolPermissionContext(
    "exam.view",
  );
  const canManage = canManageExams(user);
  const { exams, schedules } = await getExamsWithSchedules(schoolId, user);

  let sessions: ExamSessionOption[] = [];
  let classes: ExamClassOption[] = [];
  let subjects: ExamSubjectOption[] = [];

  if (canManage) {
    const [sessionRows, classRows, subjectRows] = await Promise.all([
      getAcademicSessions(schoolId),
      getClassesWithDetails(schoolId),
      getSubjectsWithDetails(schoolId),
    ]);

    sessions = sessionRows.map((session) => ({
      id: session.id,
      name: session.name,
      isActive: session.isActive,
    }));
    classes = classRows.map((schoolClass) => ({
      id: schoolClass.id,
      name: schoolClass.name,
      academicSessionId: schoolClass.academicSessionId,
      academicSessionName: schoolClass.academicSessionName,
    }));
    subjects = subjectRows.map((subject) => ({
      id: subject.id,
      name: subject.name,
      code: subject.code,
    }));
  }

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Examination management"
        title="Examinations"
        description="Create examinations, schedule class subjects, and review exam dates and marks."
      />

      {!canManage ? (
        <ReadOnlyNotice
          message={
            isGuest ? EXAM_GUEST_READ_ONLY_MESSAGE : EXAM_READ_ONLY_NOTICE
          }
        />
      ) : null}

      <ExamsManager
        exams={exams}
        schedules={schedules}
        sessions={sessions}
        classes={classes}
        subjects={subjects}
        canManage={canManage}
      />
    </div>
  );
}
