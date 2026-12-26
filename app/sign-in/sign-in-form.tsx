"use client";

import { Loader2 } from "lucide-react";
import { useActionState } from "react";

import { signInAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SignInActionState } from "@/lib/auth/action-state";

const initialState: SignInActionState = { status: "idle" };

type SignInFormProps = {
  callbackUrl: string;
  initialError?: string;
};

export function SignInForm({ callbackUrl, initialError }: SignInFormProps) {
  const [state, formAction, pending] = useActionState(
    signInAction,
    initialState,
  );

  const errorMessage =
    state.message ?? (state.status === "idle" ? initialError : undefined);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="callbackUrl" value={callbackUrl} />

      <div className="space-y-2">
        <label htmlFor="schoolId" className="text-sm font-medium">
          School ID
        </label>
        <Input
          id="schoolId"
          name="schoolId"
          type="text"
          autoComplete="organization"
          placeholder="e.g. EDUSYNC23"
          required
          aria-invalid={state.fieldErrors?.schoolId ? true : undefined}
          aria-describedby={
            state.fieldErrors?.schoolId ? "school-id-error" : undefined
          }
        />
        {state.fieldErrors?.schoolId ? (
          <p id="school-id-error" className="text-sm text-destructive">
            {state.fieldErrors.schoolId}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <label htmlFor="username" className="text-sm font-medium">
          Username
        </label>
        <Input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          placeholder="Your school username"
          required
          aria-invalid={state.fieldErrors?.username ? true : undefined}
          aria-describedby={
            state.fieldErrors?.username ? "username-error" : undefined
          }
        />
        {state.fieldErrors?.username ? (
          <p id="username-error" className="text-sm text-destructive">
            {state.fieldErrors.username}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-medium">
          Password
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={state.fieldErrors?.password ? true : undefined}
          aria-describedby={
            state.fieldErrors?.password ? "password-error" : undefined
          }
        />
        {state.fieldErrors?.password ? (
          <p id="password-error" className="text-sm text-destructive">
            {state.fieldErrors.password}
          </p>
        ) : null}
      </div>

      {errorMessage ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {errorMessage}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? (
          <>
            <Loader2 className="animate-spin" aria-hidden="true" />
            Signing in...
          </>
        ) : (
          "Sign in"
        )}
      </Button>
    </form>
  );
}
