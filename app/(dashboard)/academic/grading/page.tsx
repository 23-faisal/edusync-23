import type { Metadata } from "next";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { GradingScalesManager } from "@/components/grading/GradingScalesManager";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  canManageGrading,
  GRADING_GUEST_READ_ONLY_MESSAGE,
  GRADING_READ_ONLY_NOTICE,
} from "@/lib/grading/access";
import { getGradingScalesWithBands } from "@/lib/grading/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Grading Scales | EduSync 23",
  description:
    "Configure school grading scales and grade bands with percentage ranges.",
};

export default async function GradingScalesPage() {
  const { user, schoolId, isGuest } = await requireSchoolPermissionContext(
    "grading.view",
  );
  const canManage = canManageGrading(user);
  const { scales, bands } = await getGradingScalesWithBands(schoolId);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Grading configuration"
        title="Grading scales"
        description="Define the school's grading scales and grade bands, including percentage ranges and optional grade points."
      />

      {!canManage ? (
        <ReadOnlyNotice
          message={
            isGuest
              ? GRADING_GUEST_READ_ONLY_MESSAGE
              : GRADING_READ_ONLY_NOTICE
          }
        />
      ) : null}

      <GradingScalesManager
        scales={scales}
        bands={bands}
        canManage={canManage}
      />
    </div>
  );
}
