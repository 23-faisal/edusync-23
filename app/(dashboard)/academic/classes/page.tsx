import type { Metadata } from "next";

import { AcademicClassesManager } from "@/components/academic/AcademicClassesManager";
import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  ACADEMIC_VIEW_ROLES,
  canManageAcademics,
  READ_ONLY_NOTICE,
} from "@/lib/academic/access";
import { getAcademicSessions, getClassesWithDetails } from "@/lib/academic/queries";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Classes | EduSync 23",
  description: "Manage classes, their academic sessions, and active status.",
};

export default async function AcademicClassesPage() {
  const { user, schoolId } = await requireSchoolRoleContext(
    ACADEMIC_VIEW_ROLES,
  );
  const canManage = canManageAcademics(user);
  const [sessions, classes] = await Promise.all([
    getAcademicSessions(schoolId),
    getClassesWithDetails(schoolId),
  ]);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Academic management"
        title="Classes"
        description="Create classes within academic sessions and keep their status up to date."
      />

      {!canManage ? <ReadOnlyNotice message={READ_ONLY_NOTICE} /> : null}

      <AcademicClassesManager
        classes={classes.map((item) => ({
          id: item.id,
          name: item.name,
          academicSessionId: item.academicSessionId,
          academicSessionName: item.academicSessionName,
          sectionCount: item.sectionCount,
          isActive: item.isActive,
        }))}
        sessions={sessions.map((session) => ({
          id: session.id,
          name: session.name,
          isActive: session.isActive,
        }))}
        canManage={canManage}
      />
    </div>
  );
}
