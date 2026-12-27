import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export default async function StudentDashboardPage() {
  const { user, school } = await requireSchoolPermissionContext(
    "school.student_dashboard.view",
  );

  return (
    <PagePlaceholder
      title={`${school.name} Student Dashboard`}
      description={`Welcome, ${user.name ?? "Student"}. Your attendance, results, fees, and notices for ${school.code} will appear here.`}
    />
  );
}
