import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { USER_ROLES } from "@/lib/auth/roles";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export default async function CalendarPage() {
  await requireSchoolRoleContext(USER_ROLES);

  return (
    <PagePlaceholder
      title="Calendar"
      description="Timetable, events, and academic calendar views will be built in a later phase."
    />
  );
}
