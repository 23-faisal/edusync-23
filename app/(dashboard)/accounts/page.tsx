import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireRole } from "@/lib/auth/session";

export default async function AccountsDashboardPage() {
  const user = await requireRole("accounts");

  return (
    <PagePlaceholder
      title="Accounts Dashboard"
      description={`Welcome, ${user.name ?? "Accounts"}. Fee collection, dues, transactions, and receipts for your school will appear here.`}
    />
  );
}
