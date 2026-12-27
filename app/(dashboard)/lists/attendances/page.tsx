import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export default async function AttendancesPage() {
  await requireSchoolPermissionContext("attendance.view");

  return (
    <PagePlaceholder
      title="Attendance"
      description="Attendance marking and history will be available in the attendance phase."
    />
  );
}
