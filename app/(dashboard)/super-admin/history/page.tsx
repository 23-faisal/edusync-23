import type { Metadata } from "next";

import { AuditLogTable } from "@/components/schools/AuditLogTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { requireRole } from "@/lib/auth/session";
import { getGlobalAuditLogs } from "@/lib/schools/management-queries";

export const metadata: Metadata = {
  title: "Global History | EduSync 23",
  description:
    "Review the append-only audit history of platform and school actions across all schools.",
};

export default async function SuperAdminHistoryPage() {
  await requireRole("super_admin");
  const logs = await getGlobalAuditLogs(500);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Platform administration"
        title="Global history"
        description="An append-only record of school management and school activity across every school. Entries cannot be edited or deleted."
      />
      <AuditLogTable logs={logs} showSchool />
    </div>
  );
}
