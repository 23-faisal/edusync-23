import type { Metadata } from "next";

import Link from "next/link";

import { ChangePasswordForm } from "./change-password-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Settings | EduSync 23",
  description: "Manage your EduSync 23 account settings.",
};

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <div className="space-y-4 p-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage the account for {user.username ?? user.email ?? "your profile"}.
        </p>
      </div>

      <Card className="max-w-xl bg-white">
        <CardHeader>
          <CardTitle>Change password</CardTitle>
          <CardDescription>
            Enter your current password and choose a new one. Accounts are
            created by school administrators.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {user.isGuest ? (
            <div className="space-y-3 text-sm text-muted-foreground">
              <p>
                You are browsing in guest preview mode. Sign in with a real
                account to change your password.
              </p>
              <Button asChild variant="outline">
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </div>
          ) : (
            <ChangePasswordForm />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
