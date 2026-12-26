import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { USER_ROLES } from "@/lib/auth/roles";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export default async function AttendancesPage() {
  await requireSchoolRoleContext(USER_ROLES);

  return (
    <PagePlaceholder
      title="Attendance"
      description="Attendance marking and history will be available in the attendance phase."
    />
  );
}
