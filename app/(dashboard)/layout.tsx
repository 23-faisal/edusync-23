import type { Metadata } from "next";

import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { requireUser } from "@/lib/auth/session";
import { getOptionalSchoolContext } from "@/lib/schools/context";
import { getSuperAdminSchoolSwitcherData } from "@/lib/schools/queries";

export const metadata: Metadata = {
  title: "EduSync 23",
  description:
    "EduSync 23 aims to simplify school operations by bringing all academic and administrative activities into one unified platform, improving efficiency, transparency, and communication among administrators, teachers, students, and parents. ",
};

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireUser();
  const [schoolSwitcher, context] = await Promise.all([
    user.role === "super_admin"
      ? getSuperAdminSchoolSwitcherData()
      : Promise.resolve(null),
    getOptionalSchoolContext(),
  ]);
  const activeSchool = context
    ? {
        id: context.school.id,
        code: context.school.code,
        name: context.school.name,
      }
    : null;

  return (
    <DashboardShell
      user={{
        name: user.name ?? "User",
        email: user.email ?? "",
        role: user.role,
        isGuest: user.isGuest ?? false,
      }}
      schoolSwitcher={schoolSwitcher}
      activeSchool={activeSchool}
    >
      {children}
    </DashboardShell>
  );
}
