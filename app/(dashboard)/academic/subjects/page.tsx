import type { Metadata } from "next";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { AcademicSubjectsManager } from "@/components/academic/AcademicSubjectsManager";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  canManageAcademics,
  READ_ONLY_NOTICE,
} from "@/lib/academic/access";
import { getSubjectsWithDetails } from "@/lib/academic/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Subjects | EduSync 23",
  description: "Manage school subjects, codes, descriptions, and status.",
};

export default async function AcademicSubjectsPage() {
  const { user, schoolId } = await requireSchoolPermissionContext(
    "academic.view",
  );
  const canManage = canManageAcademics(user);
  const subjects = await getSubjectsWithDetails(schoolId);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Academic management"
        title="Subjects"
        description="Maintain the subject catalogue used by assignments and class routines."
      />

      {!canManage ? <ReadOnlyNotice message={READ_ONLY_NOTICE} /> : null}

      <AcademicSubjectsManager
        subjects={subjects.map((subject) => ({
          id: subject.id,
          name: subject.name,
          code: subject.code,
          description: subject.description,
          isActive: subject.isActive,
          assignmentCount: subject.assignmentCount,
        }))}
        canManage={canManage}
      />
    </div>
  );
}
