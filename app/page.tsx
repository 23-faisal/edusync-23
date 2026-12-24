import { redirect } from "next/navigation";

import { getDashboardPathForRole } from "@/lib/auth/redirect";
import { getOptionalUser } from "@/lib/auth/session";

export default async function Home() {
  const user = await getOptionalUser();

  if (!user) {
    redirect("/sign-in");
  }

  redirect(getDashboardPathForRole(user.role));
}
