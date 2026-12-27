"use client";

import { KeyRound, Trash2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { FieldError } from "@/components/academic/FormHelpers";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { FormDialog } from "@/components/shared/FormDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getRoleLabel } from "@/lib/auth/roles";
import {
  changeSchoolUserPasswordAction,
  createAccountsUserAction,
  removeAccountsUserAction,
} from "@/lib/schools/account-actions";
import type { SchoolAccountRow } from "@/lib/schools/account-queries";

function ChangeSchoolUserPasswordDialog({
  account,
}: {
  account: SchoolAccountRow;
}) {
  return (
    <FormDialog
      trigger={
        <Button
          type="button"
          variant="outline"
          size="xs"
          aria-label={`Change password for ${account.name}`}
        >
          <KeyRound aria-hidden="true" />
          Change password
        </Button>
      }
      title={`Change password for ${account.name}`}
      description="Set a new password for this account. Share it securely; no password reset email is sent and no forced password change is required."
      submitLabel="Update password"
      action={changeSchoolUserPasswordAction}
    >
      {(state, pending) => (
        <>
          <input type="hidden" name="userId" value={account.id} />

          <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
            <p className="font-medium">{account.name}</p>
            <p className="text-xs text-muted-foreground">
              {getRoleLabel(account.role)} · Username:{" "}
              <span className="font-mono">{account.username ?? "—"}</span>
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`account-password-${account.id}`}>
                New password
              </Label>
              <Input
                id={`account-password-${account.id}`}
                name="password"
                type="password"
                autoComplete="new-password"
                required
                disabled={pending}
                aria-invalid={state.fieldErrors?.password ? true : undefined}
              />
              <FieldError message={state.fieldErrors?.password} />
            </div>

            <div className="space-y-2">
              <Label htmlFor={`account-confirm-password-${account.id}`}>
                Confirm password
              </Label>
              <Input
                id={`account-confirm-password-${account.id}`}
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                disabled={pending}
                aria-invalid={
                  state.fieldErrors?.confirmPassword ? true : undefined
                }
              />
              <FieldError message={state.fieldErrors?.confirmPassword} />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Use at least 8 characters with letters and numbers. The account
            keeps this password until an administrator changes it again.
          </p>
        </>
      )}
    </FormDialog>
  );
}

function RemoveAccountsUserButton({
  account,
}: {
  account: SchoolAccountRow;
}) {
  const router = useRouter();

  async function handleRemove() {
    const result = await removeAccountsUserAction(account.id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  return (
    <ConfirmDialog
      trigger={
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="text-destructive hover:text-destructive"
          aria-label={`Remove ${account.name}`}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      }
      title={`Remove ${account.name}?`}
      description="This removes the Accounts user's sign-in access. Existing history remains intact, and the account cannot be restored without creating it again."
      confirmLabel="Remove accounts user"
      onConfirm={handleRemove}
    />
  );
}

export function SchoolAccountsManager({
  accounts,
  schoolCode,
  schoolName,
  canManageAccounts,
  canChangePasswords,
}: {
  accounts: SchoolAccountRow[];
  schoolCode: string;
  schoolName: string;
  canManageAccounts: boolean;
  canChangePasswords: boolean;
}) {
  const columns: Array<DataTableColumn<SchoolAccountRow>> = [
    {
      id: "name",
      header: "Account",
      cell: (account) => (
        <div className="min-w-40">
          <p className="font-medium">{account.name}</p>
          <p className="text-xs text-muted-foreground">{account.email}</p>
        </div>
      ),
      sortValue: (account) => account.name,
    },
    {
      id: "username",
      header: "Username",
      cell: (account) => (
        <span className="font-mono text-xs">{account.username ?? "—"}</span>
      ),
      sortValue: (account) => account.username ?? "",
    },
    {
      id: "role",
      header: "Role",
      cell: (account) => (
        <Badge variant="outline">{getRoleLabel(account.role)}</Badge>
      ),
      sortValue: (account) => account.role,
    },
    {
      id: "status",
      header: "Status",
      cell: (account) => (
        <Badge variant={account.isActive ? "default" : "secondary"}>
          {account.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
      sortValue: (account) => (account.isActive ? "active" : "inactive"),
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (account) => (
        <div className="flex items-center justify-end gap-1.5">
          {account.role === "admin" ? (
            <span className="text-xs text-muted-foreground">
              Super Admin manages Administrator passwords
            </span>
          ) : (
            <>
              {canChangePasswords ? (
                <ChangeSchoolUserPasswordDialog account={account} />
              ) : null}
              {canManageAccounts && account.role === "accounts" ? (
                <RemoveAccountsUserButton account={account} />
              ) : null}
            </>
          )}
        </div>
      ),
    },
  ];

  const filters: Array<DataTableFilter<SchoolAccountRow>> = [
    {
      key: "role",
      label: "Role",
      allLabel: "All roles",
      options: [
        { label: "Administrator", value: "admin" },
        { label: "Accounts", value: "accounts" },
        { label: "Class Teacher", value: "class_teacher" },
        { label: "Teacher", value: "teacher" },
        { label: "Student", value: "student" },
        { label: "Parent", value: "parent" },
      ],
      getValue: (account) => account.role,
    },
    {
      key: "status",
      label: "Status",
      allLabel: "All statuses",
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
      ],
      getValue: (account) => (account.isActive ? "active" : "inactive"),
    },
  ];

  return (
    <DataTable
      caption="School accounts"
      columns={columns}
      data={accounts}
      filters={filters}
      getRowId={(account) => account.id}
      getSearchValue={(account) =>
        [
          account.name,
          account.email,
          account.username ?? "",
          account.role,
          getRoleLabel(account.role),
          account.isActive ? "active" : "inactive",
        ].join(" ")
      }
      searchLabel="Search school accounts"
      searchPlaceholder="Search names, usernames, emails, or roles..."
      pageSizeOptions={[5, 10, 25]}
      defaultPageSize={10}
      toolbarActions={
        canManageAccounts ? (
          <FormDialog
            trigger={
              <Button type="button" size="sm">
                <UserPlus aria-hidden="true" />
                Add accounts user
              </Button>
            }
            title={`Add an accounts user to ${schoolName}`}
            description={`Create an Accounts account for ${schoolName}. Share the credentials securely after creating the account.`}
            submitLabel="Create accounts user"
            action={createAccountsUserAction}
          >
            {(state, pending) => (
              <>
                <div className="space-y-2">
                  <Label htmlFor="school-accounts-full-name">Full name</Label>
                  <Input
                    id="school-accounts-full-name"
                    name="fullName"
                    placeholder="Accounts Officer"
                    required
                    disabled={pending}
                    aria-invalid={
                      state.fieldErrors?.fullName ? true : undefined
                    }
                  />
                  <FieldError message={state.fieldErrors?.fullName} />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="school-accounts-username">Username</Label>
                    <Input
                      id="school-accounts-username"
                      name="username"
                      placeholder="e.g. accounts"
                      autoComplete="off"
                      required
                      disabled={pending}
                      aria-invalid={
                        state.fieldErrors?.username ? true : undefined
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      Sign-in uses School ID{" "}
                      <span className="font-mono font-medium">
                        {schoolCode}
                      </span>{" "}
                      and this username.
                    </p>
                    <FieldError message={state.fieldErrors?.username} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="school-accounts-email">Email</Label>
                    <Input
                      id="school-accounts-email"
                      name="email"
                      type="email"
                      placeholder="accounts@school.example"
                      required
                      disabled={pending}
                      aria-invalid={state.fieldErrors?.email ? true : undefined}
                    />
                    <FieldError message={state.fieldErrors?.email} />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="school-accounts-password">Password</Label>
                    <Input
                      id="school-accounts-password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      required
                      disabled={pending}
                      aria-invalid={
                        state.fieldErrors?.password ? true : undefined
                      }
                    />
                    <FieldError message={state.fieldErrors?.password} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="school-accounts-confirm-password">
                      Confirm password
                    </Label>
                    <Input
                      id="school-accounts-confirm-password"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      required
                      disabled={pending}
                      aria-invalid={
                        state.fieldErrors?.confirmPassword ? true : undefined
                      }
                    />
                    <FieldError message={state.fieldErrors?.confirmPassword} />
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">
                  Use at least 8 characters with letters and numbers. No forced
                  password change is required on first sign-in.
                </p>
              </>
            )}
          </FormDialog>
        ) : null
      }
      emptyState={
        <EmptyState
          icon={<UserPlus aria-hidden="true" />}
          title="No school accounts yet"
          description="Create an Accounts user for this school when finance staff need sign-in access."
        />
      }
    />
  );
}
