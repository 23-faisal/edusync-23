import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { USER_ROLES } from "@/lib/auth/roles";
import { requireSchoolRoleContext } from "@/lib/schools/context";

export default async function MessagesPage() {
  await requireSchoolRoleContext(USER_ROLES);

  return (
    <PagePlaceholder
      title="Messages"
      description="In-app messaging and notifications will be available in the communication phase."
    />
  );
}
