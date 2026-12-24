import { redirect } from "next/navigation";

import { getDashboardPathForRole } from "@/lib/auth/redirect";
import { requireUser } from "@/lib/auth/session";

export default async function DashboardRedirectPage() {
  const user = await requireUser();
  redirect(getDashboardPathForRole(user.role));
}
