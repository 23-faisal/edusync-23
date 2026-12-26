import type { Metadata } from "next";
import Image from "next/image";

import { SignInForm } from "./sign-in-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { continueAsGuestAction } from "@/lib/auth/actions";
import { getSafeCallbackPath } from "@/lib/auth/redirect";

export const metadata: Metadata = {
  title: "Sign in | EduSync 23",
  description: "Sign in to your EduSync 23 account.",
};

type SignInPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const callbackUrl = getSafeCallbackPath(params.callbackUrl, "");
  const initialError = params.error
    ? "Your sign-in attempt failed. Please check your details and try again."
    : undefined;

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Image
            src="/images/logo.png"
            alt="EduSync 23"
            width={48}
            height={48}
          />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Welcome to EduSync 23
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign in to access your school dashboard.
            </p>
          </div>
        </div>

        <Card className="bg-white shadow-sm">
          <CardHeader>
            <CardTitle>Sign in</CardTitle>
            <CardDescription>
              Use the School ID, username, and password provided by your school
              administrator.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <SignInForm
              callbackUrl={callbackUrl}
              initialError={initialError}
            />

            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-slate-200" />
              <span className="text-xs uppercase tracking-wide text-muted-foreground">
                or
              </span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <div className="space-y-2">
              <form action={continueAsGuestAction}>
                <Button type="submit" variant="outline" className="w-full">
                  Continue as guest
                </Button>
              </form>
              <p className="text-center text-xs text-muted-foreground">
                Explore the app with sample data. No account changes are allowed
                in guest preview mode.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
