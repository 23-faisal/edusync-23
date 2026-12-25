import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { SubjectsDataTable } from "@/components/shared/SubjectsDataTable";
import { Button } from "@/components/ui/button";
import { getSubjectsWithDetails } from "@/lib/academic/queries";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Subjects | EduSync 23",
  description: "Browse school subjects, codes, descriptions, and status.",
};

export default async function SubjectsListPage() {
  const user = await requireUser();
  const subjects = await getSubjectsWithDetails();
  const canManage = user.role === "admin" && !user.isGuest;

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        title="Subjects"
        description="Browse subjects, codes, descriptions, teacher assignments, and status."
        actions={
          canManage ? (
            <Button asChild size="sm">
              <Link href="/academic/subjects">
                <Settings aria-hidden="true" />
                Manage subjects
              </Link>
            </Button>
          ) : null
        }
      />
      <SubjectsDataTable
        subjects={subjects.map((subject) => ({
          id: subject.id,
          name: subject.name,
          code: subject.code,
          description: subject.description,
          isActive: subject.isActive,
          assignmentCount: subject.assignmentCount,
        }))}
      />
    </div>
  );
}
