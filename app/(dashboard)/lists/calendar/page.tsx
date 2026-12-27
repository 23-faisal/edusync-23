import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export default async function CalendarPage() {
  await requireSchoolPermissionContext("calendar.view");

  return (
    <PagePlaceholder
      title="Calendar"
      description="Timetable, events, and academic calendar views will be built in a later phase."
    />
  );
}
