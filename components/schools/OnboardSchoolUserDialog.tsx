"use client";

import { UserPlus } from "lucide-react";

import { FieldError } from "@/components/academic/FormHelpers";
import { FormDialog } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createSchoolAccountsUserAction,
  createSchoolAdminAction,
} from "@/lib/schools/management-actions";

export function OnboardSchoolUserDialog({
  schoolId,
  schoolCode,
  schoolName,
  role,
}: {
  schoolId: string;
  schoolCode: string;
  schoolName: string;
  role: "admin" | "accounts";
}) {
  const isAdmin = role === "admin";
  const title = isAdmin
    ? `Add an administrator to ${schoolName}`
    : `Add an accounts user to ${schoolName}`;
  const action = isAdmin
    ? createSchoolAdminAction
    : createSchoolAccountsUserAction;

  return (
    <FormDialog
      trigger={
        isAdmin ? (
          <Button type="button" size="sm">
            <UserPlus aria-hidden="true" />
            Add administrator
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm">
            <UserPlus aria-hidden="true" />
            Add accounts user
          </Button>
        )
      }
      title={title}
      description={`Create a ${isAdmin ? "school administrator" : "Accounts"} account for ${schoolName}. Share the credentials securely after creating the account.`}
      submitLabel={isAdmin ? "Create administrator" : "Create accounts user"}
      action={action}
    >
      {(state, pending) => (
        <>
          <input type="hidden" name="schoolId" value={schoolId} />

          <div className="space-y-2">
            <Label htmlFor={`onboard-${role}-full-name`}>Full name</Label>
            <Input
              id={`onboard-${role}-full-name`}
              name="fullName"
              placeholder={
                isAdmin ? "School Principal" : "Accounts Officer"
              }
              required
              disabled={pending}
              aria-invalid={state.fieldErrors?.fullName ? true : undefined}
            />
            <FieldError message={state.fieldErrors?.fullName} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`onboard-${role}-username`}>Username</Label>
              <Input
                id={`onboard-${role}-username`}
                name="username"
                placeholder="e.g. principal"
                autoComplete="off"
                required
                disabled={pending}
                aria-invalid={state.fieldErrors?.username ? true : undefined}
              />
              <p className="text-xs text-muted-foreground">
                Sign-in uses School ID{" "}
                <span className="font-mono font-medium">{schoolCode}</span> and
                this username.
              </p>
              <FieldError message={state.fieldErrors?.username} />
            </div>

            <div className="space-y-2">
              <Label htmlFor={`onboard-${role}-email`}>Email</Label>
              <Input
                id={`onboard-${role}-email`}
                name="email"
                type="email"
                placeholder="principal@school.example"
                required
                disabled={pending}
                aria-invalid={state.fieldErrors?.email ? true : undefined}
              />
              <FieldError message={state.fieldErrors?.email} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`onboard-${role}-password`}>Password</Label>
              <Input
                id={`onboard-${role}-password`}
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
              <Label htmlFor={`onboard-${role}-confirm-password`}>
                Confirm password
              </Label>
              <Input
                id={`onboard-${role}-confirm-password`}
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
  );
}
