"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";

import { signIn } from "@/auth";
import type { SignInActionState } from "@/lib/auth/action-state";
import { getSafeCallbackPath } from "@/lib/auth/redirect";
import { signInSchema } from "@/lib/auth/validation";

const INVALID_CREDENTIALS_MESSAGE =
  "Invalid school ID, username, or password. Please try again.";
const ROLE_DASHBOARD_ROUTER = "/dashboard";

export async function signInAction(
  _prevState: SignInActionState,
  formData: FormData,
): Promise<SignInActionState> {
  const requestedPath = getSafeCallbackPath(
    formData.get("callbackUrl"),
    ROLE_DASHBOARD_ROUTER,
  );
  const redirectTarget =
    requestedPath === "/" ? ROLE_DASHBOARD_ROUTER : requestedPath;

  const parsed = signInSchema.safeParse({
    schoolId: formData.get("schoolId"),
    username: formData.get("username"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;

    return {
      status: "error",
      message: "Please correct the errors below.",
      fieldErrors: {
        schoolId: fieldErrors.schoolId?.[0],
        username: fieldErrors.username?.[0],
        password: fieldErrors.password?.[0],
      },
    };
  }

  try {
    const result = await signIn("credentials", {
      schoolId: parsed.data.schoolId,
      username: parsed.data.username,
      password: parsed.data.password,
      redirect: false,
      redirectTo: redirectTarget,
    });

    if (typeof result === "string") {
      const url = new URL(result, "http://localhost");
      if (url.searchParams.get("error")) {
        return {
          status: "error",
          message: INVALID_CREDENTIALS_MESSAGE,
        };
      }
    }
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        status: "error",
        message: INVALID_CREDENTIALS_MESSAGE,
      };
    }

    throw error;
  }

  redirect(redirectTarget);
}
