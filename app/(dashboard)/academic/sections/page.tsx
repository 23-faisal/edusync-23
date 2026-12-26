import type { Metadata } from "next";

import { AcademicSectionsManager } from "@/components/academic/AcademicSectionsManager";
import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  ACADEMIC_VIEW_ROLES,
  canManageAcademics,
  READ_ONLY_NOTICE,
} from "@/lib/academic/access";
import {
  getClassesWithDetails,
  getSectionsWithDetails,
} from "@/lib/academic/queries";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Sections | EduSync 23",
  description: "Manage class sections, capacities, and class links.",
};

export default async function AcademicSectionsPage() {
  const { user, schoolId } = await requireSchoolRoleContext(
    ACADEMIC_VIEW_ROLES,
  );
  const canManage = canManageAcademics(user);
  const [classes, sections] = await Promise.all([
    getClassesWithDetails(schoolId),
    getSectionsWithDetails(schoolId),
  ]);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Academic management"
        title="Sections"
        description="Organize each class into sections and record their student capacities."
      />

      {!canManage ? <ReadOnlyNotice message={READ_ONLY_NOTICE} /> : null}

      <AcademicSectionsManager
        classes={classes.map((item) => ({
          id: item.id,
          name: item.name,
          academicSessionName: item.academicSessionName,
        }))}
        sections={sections.map((item) => ({
          id: item.id,
          name: item.name,
          capacity: item.capacity,
          classId: item.classId,
          className: item.className,
          academicSessionName: item.academicSessionName,
        }))}
        canManage={canManage}
      />
    </div>
  );
}
