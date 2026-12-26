import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { getRoleLabel } from "@/lib/auth/roles";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export default async function TeacherDashboardPage() {
  const { user, school } = await requireSchoolRoleContext([
    "class_teacher",
    "teacher",
  ]);

  return (
    <PagePlaceholder
      title={`${getRoleLabel(user.role)} Dashboard`}
      description={`Welcome, ${user.name ?? "Teacher"}. Your classes, attendance tasks, and upcoming exams for ${school.name} (${school.code}) will appear here.`}
    />
  );
}
