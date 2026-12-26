"use client";

import { KeyRound } from "lucide-react";

import { FieldError } from "@/components/academic/FormHelpers";
import { FormDialog } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changeAdminPasswordAction } from "@/lib/schools/management-actions";

export function ChangeAdminPasswordDialog({
  admin,
}: {
  admin: { id: string; name: string; username: string | null };
}) {
  return (
    <FormDialog
      trigger={
        <Button type="button" variant="outline" size="xs">
          <KeyRound aria-hidden="true" />
          Change password
        </Button>
      }
      title={`Change password for ${admin.name}`}
      description="Super Admin can set a new password for this school administrator. Share it securely; no password reset email is sent."
      submitLabel="Update password"
      action={changeAdminPasswordAction}
    >
      {(state, pending) => (
        <>
          <input type="hidden" name="userId" value={admin.id} />

          <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
            <p className="font-medium">{admin.name}</p>
            <p className="text-xs text-muted-foreground">
              Username:{" "}
              <span className="font-mono">{admin.username ?? "—"}</span>
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`admin-password-${admin.id}`}>New password</Label>
              <Input
                id={`admin-password-${admin.id}`}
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
              <Label htmlFor={`admin-confirm-password-${admin.id}`}>
                Confirm password
              </Label>
              <Input
                id={`admin-confirm-password-${admin.id}`}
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
            Use at least 8 characters with letters and numbers. Only
            Administrator accounts can have passwords changed here.
          </p>
        </>
      )}
    </FormDialog>
  );
}
