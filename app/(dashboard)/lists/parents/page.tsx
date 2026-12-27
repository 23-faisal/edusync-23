import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { ParentsDirectoryTable } from "@/components/parents/ParentsDirectoryTable";
import { Button } from "@/components/ui/button";
import { getParentsWithDetails } from "@/lib/parents/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Parents | EduSync 23",
  description:
    "Browse parents and guardians with their linked students, contact details, and account status.",
};

export default async function ParentsListPage() {
  const { schoolId } = await requireSchoolPermissionContext(
    "parent.directory.view",
  );
  const parents = await getParentsWithDetails(schoolId);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        title="Parents"
        description="Browse parents and guardians with their linked students, contact details, and account status."
        actions={
          <Button asChild size="sm">
            <Link href="/parents">
              <Settings aria-hidden="true" />
              Manage parents
            </Link>
          </Button>
        }
      />
      <ParentsDirectoryTable
        parents={parents.map((parent) => ({
          id: parent.id,
          name: parent.name,
          username: parent.username,
          email: parent.email,
          userIsActive: parent.userIsActive,
          phone: parent.phone,
          occupation: parent.occupation,
          address: parent.address,
          children: parent.children,
        }))}
      />
    </div>
  );
}
