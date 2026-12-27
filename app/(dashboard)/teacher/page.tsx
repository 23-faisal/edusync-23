import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { getRoleLabel } from "@/lib/auth/roles";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export default async function TeacherDashboardPage() {
  const { user, school } = await requireSchoolPermissionContext(
    "school.teacher_dashboard.view",
  );

  return (
    <PagePlaceholder
      title={`${getRoleLabel(user.role)} Dashboard`}
      description={`Welcome, ${user.name ?? "Teacher"}. Your classes, attendance tasks, and upcoming exams for ${school.name} (${school.code}) will appear here.`}
    />
  );
}
