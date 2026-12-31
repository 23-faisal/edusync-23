import type { Metadata } from "next";
import Link from "next/link";
import { ReceiptText } from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { FeeSetupManager } from "@/components/fees/FeeSetupManager";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import {
  canManageFees,
  FEES_GUEST_READ_ONLY_MESSAGE,
  FEES_READ_ONLY_NOTICE,
} from "@/lib/fees/access";
import { getFeeSetupWorkspace } from "@/lib/fees/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Fee Setup | EduSync 23",
  description:
    "Configure school fee categories and fee structures with amounts, frequencies, and due dates.",
};

export default async function FeeSetupPage() {
  const { user, schoolId, isGuest } = await requireSchoolPermissionContext(
    "finance.setup.view",
  );
  const canManage = canManageFees(user);
  const workspace = await getFeeSetupWorkspace(schoolId);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Accounts and fees"
        title="Fee categories & structures"
        description="Configure the school's fee categories and fee structures for each academic session and class. Only Accounts users and Super Admins can create or change finance setup; Administrators have read-only access."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/student-fees">
                <ReceiptText aria-hidden="true" />
                Student fees
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/payments">
                <ReceiptText aria-hidden="true" />
                Payments &amp; ledger
              </Link>
            </Button>
          </>
        }
      />

      {!canManage ? (
        <ReadOnlyNotice
          message={
            isGuest ? FEES_GUEST_READ_ONLY_MESSAGE : FEES_READ_ONLY_NOTICE
          }
        />
      ) : null}

      <FeeSetupManager
        categories={workspace.categories}
        structures={workspace.structures}
        sessions={workspace.sessions}
        classes={workspace.classes}
        canManage={canManage}
      />
    </div>
  );
}
