import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { PageHeader } from "@/components/shared/PageHeader";
import { ParentsManager } from "@/components/parents/ParentsManager";
import { Button } from "@/components/ui/button";
import {
  canManageParents,
  PARENT_READ_ONLY_NOTICE,
} from "@/lib/parents/access";
import {
  getParentsWithDetails,
  getUnlinkedStudentsForParentLink,
} from "@/lib/parents/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Manage Parents | EduSync 23",
  description:
    "Create parent profiles with school-scoped logins and view the parent directory.",
};

export default async function ParentsPage() {
  const { user, schoolId } = await requireSchoolPermissionContext(
    "parent.directory.view",
  );
  const canManage = canManageParents(user);
  const [parents, unlinkedStudents] = await Promise.all([
    getParentsWithDetails(schoolId),
    getUnlinkedStudentsForParentLink(schoolId),
  ]);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Parent management"
        title="Parents"
        description="Create parent profiles, link their accounts to this school, and review every parent and linked student in the active school."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/lists/parents">
              <ArrowLeft aria-hidden="true" />
              View directory
            </Link>
          </Button>
        }
      />

      {!canManage ? <ReadOnlyNotice message={PARENT_READ_ONLY_NOTICE} /> : null}

      <ParentsManager
        parents={parents.map((parent) => ({
          id: parent.id,
          userId: parent.userId,
          name: parent.name,
          username: parent.username,
          email: parent.email,
          userIsActive: parent.userIsActive,
          phone: parent.phone,
          occupation: parent.occupation,
          address: parent.address,
          children: parent.children,
        }))}
        unlinkedStudents={unlinkedStudents}
        canManage={canManage}
      />
    </div>
  );
}
