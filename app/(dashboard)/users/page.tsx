import type { Metadata } from "next";

import { ReadOnlyNotice } from "@/components/academic/FormHelpers";
import { SchoolAccountsManager } from "@/components/schools/SchoolAccountsManager";
import { PageHeader } from "@/components/shared/PageHeader";
import { can } from "@/lib/auth/permissions";
import { getSchoolAccounts } from "@/lib/schools/account-queries";
import { requireSchoolPermissionContext } from "@/lib/schools/context";

export const metadata: Metadata = {
  title: "School Accounts | EduSync 23",
  description:
    "Manage school Accounts users and set passwords for staff, student, and parent accounts.",
};

export default async function SchoolAccountsPage() {
  const { user, schoolId, school } = await requireSchoolPermissionContext(
    "account.password.change_school_user",
  );
  const accounts = await getSchoolAccounts(schoolId);
  const canManageAccounts = can(user, "account.accounts_user.manage");
  const canChangePasswords = can(
    user,
    "account.password.change_school_user",
  );

  return (
    <div className="space-y-6 p-4">
      <PageHeader
        eyebrow="School account management"
        title="School accounts"
        description={`Create or remove Accounts users and set passwords for staff, student, and parent accounts at ${school.name}. Administrator passwords are managed by Super Admin.`}
      />

      <ReadOnlyNotice message="Passwords are set by authorized administrators and shared securely. Self-service password changes, password reset emails, and forced first-login password changes are not used." />

      <SchoolAccountsManager
        accounts={accounts}
        schoolCode={school.code}
        schoolName={school.name}
        canManageAccounts={canManageAccounts}
        canChangePasswords={canChangePasswords}
      />
    </div>
  );
}
