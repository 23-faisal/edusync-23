import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export default async function ParentDashboardPage() {
  const { user, school } = await requireSchoolRoleContext("parent");

  return (
    <PagePlaceholder
      title={`${school.name} Parent Dashboard`}
      description={`Welcome, ${user.name ?? "Parent"}. Your children's attendance, results, fees, and notices for ${school.code} will appear here.`}
    />
  );
}
