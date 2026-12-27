import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export default async function ParentDashboardPage() {
  const { user, school } = await requireSchoolPermissionContext(
    "school.parent_dashboard.view",
  );

  return (
    <PagePlaceholder
      title={`${school.name} Parent Dashboard`}
      description={`Welcome, ${user.name ?? "Parent"}. Your children's attendance, results, fees, and notices for ${school.code} will appear here.`}
    />
  );
}
