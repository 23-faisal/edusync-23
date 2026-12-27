import { PagePlaceholder } from "@/components/shared/PagePlaceholder";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export default async function MessagesPage() {
  await requireSchoolPermissionContext("message.view");

  return (
    <PagePlaceholder
      title="Messages"
      description="In-app messaging and notifications will be available in the communication phase."
    />
  );
}
