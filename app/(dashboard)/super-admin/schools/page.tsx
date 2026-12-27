import type { Metadata } from "next";

import { SchoolsManager } from "@/components/schools/SchoolsManager";
import { PageHeader } from "@/components/shared/PageHeader";
import { requirePermission } from "@/lib/auth/guards";
import { getManagedSchools } from "@/lib/schools/management-queries";

export const metadata: Metadata = {
  title: "Manage Schools | EduSync 23",
  description:
    "Create, edit, suspend, and reactivate schools on the EduSync 23 platform.",
};

export default async function SuperAdminSchoolsPage() {
  await requirePermission("platform.schools.view");
  const schools = await getManagedSchools();

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Platform administration"
        title="Schools"
        description="Create schools, keep contact details current, and suspend or reactivate school access. Open a school to onboard its Administrator and Accounts users."
      />
      <SchoolsManager schools={schools} />
    </div>
  );
}
