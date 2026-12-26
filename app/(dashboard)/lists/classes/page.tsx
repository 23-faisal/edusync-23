import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";

import { ClassesDataTable } from "@/components/shared/ClassesDataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import {
  ACADEMIC_VIEW_ROLES,
  canManageAcademics,
} from "@/lib/academic/access";
import { getClassesWithDetails } from "@/lib/academic/queries";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Classes | EduSync 23",
  description:
    "Browse school classes, academic sessions, sections, capacities, and status.",
};

export default async function ClassesListPage() {
  const { user, schoolId } = await requireSchoolRoleContext(
    ACADEMIC_VIEW_ROLES,
  );
  const classes = await getClassesWithDetails(schoolId);
  const canManage = canManageAcademics(user);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        title="Classes"
        description="Browse classes, academic sessions, sections, capacities, and status."
        actions={
          canManage ? (
            <Button asChild size="sm">
              <Link href="/academic/classes">
                <Settings aria-hidden="true" />
                Manage classes
              </Link>
            </Button>
          ) : null
        }
      />
      <ClassesDataTable
        classes={classes.map((item) => ({
          id: item.id,
          name: item.name,
          academicSessionName: item.academicSessionName,
          sessionIsActive: item.sessionIsActive,
          sectionCount: item.sectionCount,
          totalCapacity: item.totalCapacity,
          isActive: item.isActive,
        }))}
      />
    </div>
  );
}
