import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireRole } from "@/lib/auth/session";

export default async function TeacherDashboardPage() {
  const user = await requireRole("teacher");

  return (
    <PagePlaceholder
      title={`Teacher Dashboard`}
      description={`Welcome, ${user.name ?? "Teacher"}. Your classes, attendance tasks, and upcoming exams will appear here.`}
    />
  );
}
