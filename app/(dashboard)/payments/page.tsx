import type { Metadata } from "next";
import Link from "next/link";
import { ReceiptText } from "lucide-react";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { PaymentsManager } from "@/components/payments/PaymentsManager";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import {
  canRecordPayments,
  canRecordRefunds,
  PAYMENTS_GUEST_READ_ONLY_MESSAGE,
  PAYMENTS_READ_ONLY_NOTICE,
} from "@/lib/payments/access";
import { getPaymentWorkspace } from "@/lib/payments/queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "Payments & Ledger | EduSync 23",
  description:
    "Record fee payments, refunds, and void transactions in an immutable school-scoped ledger with unique receipts and audit history.",
};

export default async function PaymentsPage() {
  const { user, schoolId, isGuest } = await requireSchoolPermissionContext(
    "finance.setup.view",
  );
  const canRecord = canRecordPayments(user);
  const canRefund = canRecordRefunds(user);
  const workspace = await getPaymentWorkspace(schoolId);

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="Accounts and fees"
        title="Payments & immutable ledger"
        description="Record fee payments, refunds, and voids for the active school. Only Accounts users and Super Admins can append ledger transactions; Administrators have read-only access. Existing ledger entries cannot be edited or deleted."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/student-fees">
                <ReceiptText aria-hidden="true" />
                Student fees
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/fees">
                <ReceiptText aria-hidden="true" />
                Fee setup
              </Link>
            </Button>
          </>
        }
      />

      {!canRecord ? (
        <ReadOnlyNotice
          message={
            isGuest ? PAYMENTS_GUEST_READ_ONLY_MESSAGE : PAYMENTS_READ_ONLY_NOTICE
          }
        />
      ) : null}

      <PaymentsManager
        fees={workspace.fees}
        transactions={workspace.transactions}
        canRecordPayments={canRecord}
        canRecordRefunds={canRefund}
      />
    </div>
  );
}
