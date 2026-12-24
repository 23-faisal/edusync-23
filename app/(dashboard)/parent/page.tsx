import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireRole } from "@/lib/auth/session";

export default async function ParentDashboardPage() {
  const user = await requireRole("parent");

  return (
    <PagePlaceholder
      title="Parent Dashboard"
      description={`Welcome, ${user.name ?? "Parent"}. Your children's attendance, results, fees, and notices will appear here.`}
    />
  );
}
