import type { Metadata } from "next";
import Link from "next/link";
import { ReceiptText } from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { StudentFeesManager } from "@/components/fees/StudentFeesManager";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import {
  canManageFees,
  FEES_GUEST_READ_ONLY_MESSAGE,
  FEES_READ_ONLY_NOTICE,
} from "@/lib/fees/access";
import { getStudentFeeWorkspace } from "@/lib/fees/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Student Fees | EduSync 23",
  description:
    "Assign fee structures to students, generate dues, and review outstanding student balances for the active school.",
};

export default async function StudentFeesPage() {
  const { user, schoolId, isGuest } = await requireSchoolPermissionContext(
    "finance.setup.view",
  );
  const canManage = canManageFees(user);
  const workspace = await getStudentFeeWorkspace(schoolId);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Accounts and fees"
        title="Student fees and dues"
        description="Assign active fee structures to students, generate missing dues for a class or session, and review student fee balances. Only Accounts users and Super Admins can change student dues; Administrators have read-only access."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/fees">
                <ReceiptText aria-hidden="true" />
                Fee setup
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

      <StudentFeesManager
        fees={workspace.fees}
        students={workspace.students}
        structures={workspace.structures}
        sessions={workspace.sessions}
        classes={workspace.classes}
        canManage={canManage}
      />
    </div>
  );
}
