import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export default async function StudentDashboardPage() {
  const { user, school } = await requireSchoolRoleContext("student");

  return (
    <PagePlaceholder
      title={`${school.name} Student Dashboard`}
      description={`Welcome, ${user.name ?? "Student"}. Your attendance, results, fees, and notices for ${school.code} will appear here.`}
    />
  );
}
