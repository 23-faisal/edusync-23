import { redirect } from "next/navigation";

import { requireSchoolPermissionContext } from "@/lib/schools/context";

export default async function AcademicPage() {
  await requireSchoolPermissionContext("academic.view");
  redirect("/academic/sessions");
}
