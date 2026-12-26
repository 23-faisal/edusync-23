import type { Metadata } from "next";

import { AcademicSessionsManager } from "@/components/academic/AcademicSessionsManager";
import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  ACADEMIC_VIEW_ROLES,
  canManageAcademics,
  READ_ONLY_NOTICE,
} from "@/lib/academic/access";
import { getAcademicSessions } from "@/lib/academic/queries";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Academic Sessions | EduSync 23",
  description:
    "Manage academic sessions, date ranges, and active session status.",
};

export default async function AcademicSessionsPage() {
  const { user, schoolId } = await requireSchoolRoleContext(
    ACADEMIC_VIEW_ROLES,
  );
  const canManage = canManageAcademics(user);
  const sessions = await getAcademicSessions(schoolId);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Academic management"
        title="Academic sessions"
        description="Create academic years, update their date ranges, and control which session is active."
      />

      {!canManage ? <ReadOnlyNotice message={READ_ONLY_NOTICE} /> : null}

      <AcademicSessionsManager
        sessions={sessions.map((session) => ({
          id: session.id,
          name: session.name,
          startDate: session.startDate,
          endDate: session.endDate,
          isActive: session.isActive,
        }))}
        canManage={canManage}
      />
    </div>
  );
}
