import type { Metadata } from "next";

import Link from "next/link";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Settings | EduSync 23",
  description: "Manage your EduSync 23 account settings.",
};

export default async function SettingsPage() {
  const user = await requirePermission("account.profile.view");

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
          <CardTitle>Password management</CardTitle>
          <CardDescription>
            Passwords are managed by authorized school administrators. Contact
            your school office to have your password changed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {user.isGuest ? (
            <div className="space-y-3 text-sm text-muted-foreground">
              <p>
                You are browsing in guest preview mode. Sign in with a real
                account to view your profile and school-managed settings.
              </p>
              <Button asChild variant="outline">
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Self-service password changes are disabled. Your Administrator
              can set a new password for you.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
