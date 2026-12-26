import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export default async function AccountsDashboardPage() {
  const { user, school } = await requireSchoolRoleContext("accounts");

  return (
    <PagePlaceholder
      title={`${school.name} Accounts Dashboard`}
      description={`Welcome, ${user.name ?? "Accounts"}. Fee collection, dues, transactions, and receipts for ${school.code} will appear here.`}
    />
  );
}
