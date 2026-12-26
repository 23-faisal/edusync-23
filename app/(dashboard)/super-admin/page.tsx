import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireRole } from "@/lib/auth/session";

export default async function SuperAdminDashboardPage() {
  const user = await requireRole("super_admin");

  return (
    <PagePlaceholder
      title="Super Admin Dashboard"
      description={`Welcome, ${user.name ?? "Super Admin"}. Cross-school oversight and school management tools will appear here.`}
    />
  );
}
