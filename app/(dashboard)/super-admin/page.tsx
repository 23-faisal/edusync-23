import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireRole } from "@/lib/auth/session";
import { getOptionalSchoolContext } from "@/lib/schools/context";

export default async function SuperAdminDashboardPage() {
  const user = await requireRole("super_admin");
  const context = await getOptionalSchoolContext();
  const activeSchoolDescription = context
    ? `Active school: ${context.school.name} (${context.school.code}).`
    : "Select an active school from the top bar to work inside a school, or clear it for global access.";

  return (
    <PagePlaceholder
      title="Super Admin Dashboard"
      description={`Welcome, ${user.name ?? "Super Admin"}. ${activeSchoolDescription} Cross-school oversight and school management tools will appear here.`}
    />
  );
}
