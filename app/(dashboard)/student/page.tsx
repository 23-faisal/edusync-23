import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireRole } from "@/lib/auth/session";

export default async function StudentDashboardPage() {
  const user = await requireRole("student");

  return (
    <PagePlaceholder
      title="Student Dashboard"
      description={`Welcome, ${user.name ?? "Student"}. Your attendance, results, fees, and notices will appear here.`}
    />
  );
}
