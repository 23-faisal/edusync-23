import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export default async function AccountsDashboardPage() {
  const { user, school } = await requireSchoolPermissionContext(
    "school.accounts_dashboard.view",
  );

  return (
    <PagePlaceholder
      title={`${school.name} Accounts Dashboard`}
      description={`Welcome, ${user.name ?? "Accounts"}. Fee collection, dues, transactions, and receipts for ${school.code} will appear here.`}
    />
  );
}
