import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { getRoleLabel } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/session";

export default async function TeacherDashboardPage() {
  const user = await requireRole(["class_teacher", "teacher"]);

  return (
    <PagePlaceholder
      title={`${getRoleLabel(user.role)} Dashboard`}
      description={`Welcome, ${user.name ?? "Teacher"}. Your classes, attendance tasks, and upcoming exams will appear here.`}
    />
  );
}
